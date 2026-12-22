// Lobby Lens $0 pipeline guards.
// Pure functions, no network, no dependencies. The refresh job downloads
// raw filings, caches them by content hash, re-parses only diffs, validates
// the candidate snapshot, and swaps it in only if every sanity check passes.
// On any failure the last good snapshot stays live and the job fails loudly.
import { createHash } from "node:crypto";

export function hashContent(content) {
  return createHash("sha256").update(content).digest("hex");
}

// Cache/diff planning: given the previous cache manifest
// ({ [sourceId]: { hash, parsedAt } }) and fresh downloads
// ([{ sourceId, content }]), decide what actually needs re-parsing.
export function planParse(cacheManifest = {}, downloads = []) {
  const toParse = [];
  const skipped = [];
  const nextManifest = { ...cacheManifest };
  for (const d of downloads) {
    const hash = hashContent(d.content);
    const cached = cacheManifest[d.sourceId];
    if (cached && cached.hash === hash) {
      skipped.push({ sourceId: d.sourceId, hash, reason: "unchanged-in-cache" });
    } else {
      toParse.push({ sourceId: d.sourceId, hash, reason: cached ? "content-changed" : "new-source" });
      nextManifest[d.sourceId] = { hash, parsedAt: null }; // stamped after successful parse
    }
  }
  return { toParse, skipped, nextManifest };
}

export function stampParsed(manifest, sourceId, isoNow) {
  if (!manifest[sourceId]) throw new Error(`unknown source in cache manifest: ${sourceId}`);
  return { ...manifest, [sourceId]: { ...manifest[sourceId], parsedAt: isoNow } };
}

// Freshness classification. The whole point: "the source has not published
// anything new" and "our parser broke / the schema shifted" are different
// failures with different owners, and the stale flag must say which.
// Federal FEC/LDA feeds are structured; state portals (NJ ELEC) are the
// brittle link, so parser/schema failures are expected there first.
export function classifyFreshness({
  now,
  lastSourceUpdate, // ISO date the source last published new data, or null
  lastSuccessfulParse, // ISO date our parser last succeeded, or null
  cadenceDays, // expected filing cadence for this source
  parserError = null, // string if the latest parse attempt threw
  schemaHash = null, // hash of the shape we just saw
  expectedSchemaHash = null, // hash of the shape we know how to parse
}) {
  if (parserError) {
    return { status: "parser-broken", owner: "us", detail: String(parserError) };
  }
  if (schemaHash && expectedSchemaHash && schemaHash !== expectedSchemaHash) {
    return { status: "schema-shifted", owner: "us", detail: "source layout/schema changed; parser needs updating before any new snapshot can be trusted" };
  }
  if (!lastSuccessfulParse) {
    return { status: "never-parsed", owner: "us", detail: "no successful parse on record" };
  }
  const ageDays = (Date.parse(now) - Date.parse(lastSuccessfulParse)) / 86400000;
  if (ageDays <= cadenceDays) {
    return { status: "fresh", owner: null, detail: `parsed ${Math.floor(ageDays)}d ago, within ${cadenceDays}d cadence` };
  }
  // Past cadence with a healthy parser: the source simply has not updated.
  const sourceAge = lastSourceUpdate
    ? Math.floor((Date.parse(now) - Date.parse(lastSourceUpdate)) / 86400000)
    : null;
  return {
    status: "stale-source",
    owner: "source",
    detail: sourceAge === null
      ? `no new source data within ${cadenceDays}d cadence; parser healthy`
      : `source last updated ${sourceAge}d ago (cadence ${cadenceDays}d); parser healthy`,
  };
}

// Snapshot sanity gate. A rate-limited or partial API response must fail
// loudly here and never overwrite the last good snapshot.
export function validateSnapshot(candidate, lastGood, opts = {}) {
  const {
    maxRowDropRatio = 0.5, // candidate may not lose >50% of rows vs last good
    maxRowSpikeRatio = 5, // >5x rows is a parser/merge bug until proven otherwise
    futureToleranceDays = 1,
    now = new Date().toISOString(),
    requiredFields = [],
  } = opts;
  const errors = [];
  const warnings = [];

  if (!candidate || !Array.isArray(candidate.rows)) {
    return { ok: false, errors: ["candidate snapshot has no rows array"], warnings };
  }
  if (candidate.rows.length === 0) errors.push("candidate snapshot is empty (0 rows)");

  if (lastGood && Array.isArray(lastGood.rows) && lastGood.rows.length > 0) {
    const ratio = candidate.rows.length / lastGood.rows.length;
    if (ratio < 1 - maxRowDropRatio) {
      errors.push(`row count collapsed: ${candidate.rows.length} vs last good ${lastGood.rows.length} (partial/rate-limited response suspected)`);
    }
    if (ratio > maxRowSpikeRatio) {
      errors.push(`row count spiked: ${candidate.rows.length} vs last good ${lastGood.rows.length} (duplicate merge suspected)`);
    }
  }

  // Date sanity: newest record may not be from the future, and coverage may
  // not move backwards versus the last good snapshot.
  const dates = candidate.rows.map((r) => r.date).filter(Boolean).sort();
  if (dates.length === 0 && candidate.rows.length > 0) {
    warnings.push("no dated rows; date sanity could not be checked");
  } else if (dates.length > 0) {
    const newest = dates[dates.length - 1];
    const futureLimit = Date.parse(now) + futureToleranceDays * 86400000;
    if (Date.parse(newest) > futureLimit) {
      errors.push(`newest record date ${newest} is in the future`);
    }
    if (lastGood?.newestDate && newest < lastGood.newestDate) {
      errors.push(`coverage moved backwards: newest ${newest} < last good ${lastGood.newestDate}`);
    }
    candidate.newestDate = newest;
  }

  for (const field of requiredFields) {
    const missing = candidate.rows.filter((r) => r[field] === undefined || r[field] === null || r[field] === "").length;
    if (missing > 0) errors.push(`${missing} rows missing required field "${field}"`);
  }

  if (candidate.schemaHash && opts.expectedSchemaHash && candidate.schemaHash !== opts.expectedSchemaHash) {
    errors.push("schema hash mismatch: source layout shifted; refusing to swap snapshot");
  }

  return { ok: errors.length === 0, errors, warnings };
}

// The swap decision, in one place so the workflow and tests share it.
export function decideSnapshotSwap(candidate, lastGood, opts = {}) {
  const verdict = validateSnapshot(candidate, lastGood, opts);
  if (!verdict.ok) {
    return {
      action: "keep-last-good",
      failLoudly: true,
      snapshot: lastGood,
      errors: verdict.errors,
      warnings: verdict.warnings,
      message: `REFUSING snapshot swap, last good stays live: ${verdict.errors.join("; ")}`,
    };
  }
  return {
    action: "swap-in-candidate",
    failLoudly: false,
    snapshot: candidate,
    errors: [],
    warnings: verdict.warnings,
    message: `snapshot accepted: ${candidate.rows.length} rows, newest ${candidate.newestDate ?? "n/a"}`,
  };
}

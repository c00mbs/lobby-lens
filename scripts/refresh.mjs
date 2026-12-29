#!/usr/bin/env node
// Lobby Lens data refresh — producer + gate in one fail-closed job.
//
// What this job automates: LDA.gov (Lobbying Disclosure Act) filings for one
// complete quarter, fetched from the official REST API, parsed into a
// candidate snapshot, validated, and swapped in as the last good snapshot
// only if every check passes.
//
// What this job does NOT automate: FEC, OpenSecrets, NJ ELEC, House Clerk,
// and Capitol Trades figures. Those are manual-review sources; every run
// prints them labeled MANUAL so nobody mistakes a green refresh for
// "everything is current." There is no scraping of those publishers here.
//
// Failure contract: on any error — network, rate limit, schema shift,
// incomplete pagination, sanity failure — this job writes nothing, exits
// non-zero, and the previous last good snapshot stays live untouched.
//
// Auth: LDA_API_KEY is optional. Anonymous access is throttled to
// 15 requests/minute by LDA.gov; a registered key raises that to
// 120/minute. The key is read from the environment, sent only to lda.gov,
// and never logged or written into any snapshot.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCandidateSnapshot,
  buildLdaFilingsUrl,
  buildPublishedManifest,
  classifyBaseline,
  decideRefresh,
  manualSourceReport,
  parseLdaPage,
  parseOfflineFixture,
  parseRefreshArgs,
} from "../src/refresh-producer.mjs";

const PROJECT_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const REQUEST_TIMEOUT_MS = 30_000;
// LDA.gov published throttles: 15/min anonymous, 120/min with a registered
// key. Pace just under each ceiling instead of bursting into a 429.
const PACE_MS = { anonymous: 4_100, registered: 600 };

const HELP = `Lobby Lens refresh (LDA.gov producer, fail-closed)

Usage: node scripts/refresh.mjs [options]

Options:
  --dry-run               Fetch/parse/validate and report; write nothing.
  --offline-fixture PATH  Read LDA page envelope(s) from a local JSON file
                          instead of the network. For tests and rehearsals.
  --year YYYY             Filing year (default: latest complete quarter).
  --period PERIOD         first_quarter|second_quarter|third_quarter|
                          fourth_quarter (or q1-q4). Default as above.
  --max-pages N           Stop after N pages (default 1500). A truncated
                          fetch is incomplete and will be refused.
  --page-size N           Rows per page, 1-100 (default 25 anonymous,
                          100 with LDA_API_KEY set; LDA.gov may cap lower,
                          completeness checks catch any shortfall).
  --candidate-out PATH    LDA candidate snapshot path
                          (default data/lda-candidate-snapshot.json).
  --last-good PATH        Typed LDA last-good snapshot path
                          (default data/lda-last-good-snapshot.json).
                          The legacy data/last-good-snapshot.json holds
                          source-registry records, is NOT an LDA baseline,
                          and is never compared against or overwritten.
  --manifest-out PATH     Published dataset manifest the public app reads
                          (default data/published-dataset.json), written
                          last as the atomic commit point.
  --accept-schema-change  Human sign-off: accept an LDA schema-fingerprint
                          change after reviewing the new filing shape.
  --help                  This text.

Environment:
  LDA_API_KEY             Optional registered LDA.gov API key. Raises the
                          throttle from 15/min to 120/min. Never logged.

Exit codes: 0 = snapshot accepted (or dry-run validation passed);
1 = refused/failed, nothing written, last good stays live.
Manual sources (FEC, OpenSecrets, NJ ELEC, House Clerk, Capitol Trades)
are never fetched by this job.`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function resolvePath(maybePath, fallbackRelative) {
  return maybePath ? resolve(maybePath) : join(PROJECT_ROOT, fallbackRelative);
}

// Missing last good = first run (allowed, loudly noted). Corrupt last good
// = stop: without a trustworthy baseline we cannot judge the candidate,
// and overwriting the only copy would destroy the evidence.
function readLastGood(path) {
  if (!existsSync(path)) return null;
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (err) {
    throw new Error(`last good snapshot at ${path} is unreadable JSON (${err.message}); refusing to overwrite it`);
  }
}

function atomicWriteJson(path, value) {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp-${process.pid}`;
  writeFileSync(tmp, JSON.stringify(value, null, 2) + "\n");
  renameSync(tmp, path);
}

async function fetchLdaPages(opts, apiKey) {
  const pageSize = opts.pageSize ?? (apiKey ? 100 : 25);
  const paceMs = apiKey ? PACE_MS.registered : PACE_MS.anonymous;
  const pages = [];

  for (let page = 1; page <= opts.maxPages; page += 1) {
    const url = buildLdaFilingsUrl({
      filingYear: opts.filingYear,
      filingPeriod: opts.filingPeriod,
      page,
      pageSize,
    });
    const headers = {
      Accept: "application/json",
      "User-Agent": "LobbyLens/1.2 (public-interest lobbying transparency; contact via project repository)",
    };
    if (apiKey) headers.Authorization = `Token ${apiKey}`;

    let response;
    try {
      response = await fetch(url, { headers, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    } catch (err) {
      throw new Error(`LDA.gov request failed on page ${page}: ${err.message}`);
    }
    if (response.status === 429) {
      // Hard stop. Hammering a throttled public API helps nobody; the last
      // good snapshot stays live and the next scheduled run can retry.
      throw new Error(
        `LDA.gov rate limit hit on page ${page} (HTTP 429). ` +
          (apiKey
            ? "A registered key is in use; wait for the throttle window to reset."
            : "Anonymous limit is 15/min; register a free LDA_API_KEY (120/min) for full-quarter fetches."),
      );
    }
    if (!response.ok) {
      throw new Error(`LDA.gov returned HTTP ${response.status} on page ${page}; refusing partial data`);
    }

    let payload;
    try {
      payload = await response.json();
    } catch {
      throw new Error(`LDA.gov page ${page} was not JSON (schema/endpoint shifted?); refusing`);
    }
    const parsed = parseLdaPage(payload); // throws on schema shift
    pages.push(payload);
    console.log(
      `  page ${page}: ${parsed.results.length} filings ` +
        `(fetched ${pages.reduce((s, p) => s + p.results.length, 0)} of ${parsed.count})`,
    );
    if (parsed.next === null) return pages;
    if (page < opts.maxPages) await sleep(paceMs);
  }
  // maxPages exhausted with a next link outstanding: return what we have.
  // The candidate will be marked incomplete and validation will refuse it.
  console.error(`  stopped at --max-pages ${opts.maxPages} with more pages outstanding`);
  return pages;
}

function printManualSources() {
  console.log("Manual-review sources (NOT fetched by this job):");
  for (const s of manualSourceReport()) {
    console.log(`  [MANUAL] ${s.publisher} — ${s.status}`);
  }
}

async function main(argv) {
  let opts;
  try {
    opts = parseRefreshArgs(argv);
  } catch (err) {
    console.error(`FAIL: ${err.message}`);
    process.exit(1);
  }
  if (opts.help) {
    console.log(HELP);
    return;
  }

  const candidatePath = resolvePath(opts.candidateOut, "data/lda-candidate-snapshot.json");
  const lastGoodPath = resolvePath(opts.lastGoodPath, "data/lda-last-good-snapshot.json");
  const manifestPath = resolvePath(opts.manifestOut, "data/published-dataset.json");
  const apiKey = process.env.LDA_API_KEY || null;

  console.log(
    `Lobby Lens refresh: LDA.gov ${opts.filingYear} ${opts.filingPeriod}` +
      `${opts.dryRun ? " (dry run, writes nothing)" : ""}` +
      `${opts.offlineFixture ? ` (offline fixture: ${opts.offlineFixture})` : ""}`,
  );
  printManualSources();

  const lastGood = readLastGood(lastGoodPath);
  const baseline = classifyBaseline(lastGood);
  console.log(`Baseline: ${baseline.kind} — ${baseline.reason}`);
  if (!baseline.isLdaBaseline) {
    console.log("First LDA ingestion: completeness/internal checks only; no ratio comparison against non-LDA records.");
  }

  let pages;
  let sourceUrl;
  if (opts.offlineFixture) {
    pages = parseOfflineFixture(readFileSync(resolve(opts.offlineFixture), "utf8"));
    sourceUrl = buildLdaFilingsUrl({ filingYear: opts.filingYear, filingPeriod: opts.filingPeriod });
    console.log(`Loaded ${pages.length} fixture page(s); no network used.`);
  } else {
    console.log(`Auth mode: ${apiKey ? "registered LDA_API_KEY present" : "anonymous (15/min throttle)"}`);
    pages = await fetchLdaPages(opts, apiKey);
    sourceUrl = buildLdaFilingsUrl({
      filingYear: opts.filingYear,
      filingPeriod: opts.filingPeriod,
      pageSize: opts.pageSize ?? (apiKey ? 100 : 25),
    });
  }

  const candidate = buildCandidateSnapshot({
    pages,
    retrievedAt: new Date().toISOString(),
    filingYear: opts.filingYear,
    filingPeriod: opts.filingPeriod,
    sourceUrl,
  });

  console.log(
    `Candidate: ${candidate.rows.length} rows, fetched ${candidate.fetchedCount}/${candidate.expectedCount}, ` +
      `complete=${candidate.complete}, newest ${candidate.newestDate ?? "n/a"}, revision ${candidate.revision}`,
  );
  console.log(
    `Reported amounts as filed: $${candidate.totals.totalReportedAmount.toLocaleString("en-US")} ` +
      `across ${candidate.totals.rowsWithReportedAmount} rows ` +
      `(${candidate.totals.rowsWithoutReportedAmount} rows reported no amount; ` +
      `amendments included as filed — not a deduplicated lobbying total).`,
  );

  const decision = decideRefresh(candidate, lastGood, {
    expectedScope: { filingYear: opts.filingYear, filingPeriod: opts.filingPeriod },
    expectedSchemaFingerprint: opts.acceptSchemaChange || !baseline.isLdaBaseline
      ? null
      : (lastGood?.schemaFingerprint ?? null),
  });
  for (const warning of decision.warnings) console.log(`WARNING: ${warning}`);

  if (decision.failLoudly) {
    console.error(`FAIL: ${decision.message}`);
    console.error("Nothing written. Last good snapshot stays live.");
    process.exit(1);
  }

  if (opts.dryRun) {
    console.log(`DRY RUN OK: ${decision.message}`);
    console.log("Dry run: nothing written.");
    return;
  }

  // Atomic publish: data files first, manifest LAST. The public app reads
  // only the manifest, so a crash mid-write leaves the previous published
  // dataset fully visible; the manifest rename is the commit point.
  atomicWriteJson(candidatePath, candidate);
  atomicWriteJson(lastGoodPath, candidate);
  atomicWriteJson(manifestPath, buildPublishedManifest(candidate));
  console.log(`OK: ${decision.message}`);
  console.log(`Published dataset ${candidate.datasetVersion} retrieved ${candidate.retrievedAt}.`);
  console.log(`Wrote ${candidatePath}, ${lastGoodPath}, and manifest ${manifestPath} (last).`);
}

main(process.argv.slice(2)).catch((err) => {
  console.error(`FAIL: ${err.message}`);
  console.error("Nothing written. Last good snapshot stays live.");
  process.exit(1);
});

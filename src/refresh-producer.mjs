// Lobby Lens refresh producer — pure parse/validate functions.
//
// No network, no filesystem, no environment access in this module. The CLI
// in scripts/refresh.mjs owns fetching and writing; everything that decides
// whether fetched data may become the live snapshot lives here so it can be
// tested offline with synthetic fixtures.
//
// Fail-closed contract: any schema surprise, incomplete pagination, or
// sanity failure produces an error, never a best-effort snapshot. A missing
// amount stays null — it is never rewritten as $0, because "no amount
// reported" (registration, no-activity report) and "$0 reported" are
// different facts.
import { createHash } from "node:crypto";

export const LDA_API_BASE = "https://lda.gov/api/v1/filings/";
export const LDA_SNAPSHOT_TYPE = "lda-filings";
export const PUBLISHED_MANIFEST_TYPE = "lobby-lens-published-dataset";

export const LDA_PERIODS = Object.freeze([
  "first_quarter",
  "second_quarter",
  "third_quarter",
  "fourth_quarter",
]);

const PERIOD_LABELS = Object.freeze({
  first_quarter: "1st Quarter (Jan 1 - Mar 31)",
  second_quarter: "2nd Quarter (Apr 1 - June 30)",
  third_quarter: "3rd Quarter (July 1 - Sep 30)",
  fourth_quarter: "4th Quarter (Oct 1 - Dec 31)",
});

const PERIOD_ALIASES = Object.freeze({
  q1: "first_quarter",
  q2: "second_quarter",
  q3: "third_quarter",
  q4: "fourth_quarter",
});

// Sources this pipeline deliberately does NOT fetch. Each one needs a human
// to read the publisher's page/report, verify the figure, and re-date the
// registry record. Listing them here — labeled manual on every run — is the
// opposite of fake automation: the refresh job says out loud what it did
// not update.
export const MANUAL_SOURCES = Object.freeze([
  Object.freeze({
    id: "fec",
    publisher: "Federal Election Commission",
    automation: "manual",
    refreshMode: "manual-review",
    note: "Campaign/PAC cycle totals are read from the FEC statistical summary by a human; this job never fetches FEC data.",
  }),
  Object.freeze({
    id: "opensecrets",
    publisher: "OpenSecrets",
    automation: "manual",
    refreshMode: "manual-review",
    note: "Lobbying totals, top-client tables, and outside-spending figures are verified against OpenSecrets pages by a human; this job never scrapes OpenSecrets.",
  }),
  Object.freeze({
    id: "nj-elec",
    publisher: "NJ Election Law Enforcement Commission",
    automation: "manual",
    refreshMode: "manual-review",
    note: "Trenton lobbying expenditures come from ELEC press releases/reports read by a human; this job never fetches ELEC data.",
  }),
  Object.freeze({
    id: "house-clerk",
    publisher: "House Clerk",
    automation: "manual",
    refreshMode: "manual-review",
    note: "Periodic Transaction Reports are range-disclosed PDFs read by a human; this job never parses Clerk filings.",
  }),
  Object.freeze({
    id: "capitol-trades",
    publisher: "Capitol Trades via Motley Fool",
    automation: "manual",
    refreshMode: "manual-review",
    note: "Congressional trading compilations are tracker estimates verified by a human; this job never fetches tracker data.",
  }),
]);

export function manualSourceReport() {
  return MANUAL_SOURCES.map((s) => ({ ...s, status: "manual-review-required" }));
}

export function periodLabel(period) {
  return PERIOD_LABELS[period] ?? null;
}

export function normalizePeriod(value) {
  if (typeof value !== "string") return null;
  const v = value.trim().toLowerCase();
  if (LDA_PERIODS.includes(v)) return v;
  return PERIOD_ALIASES[v] ?? null;
}

// The most recent quarter that has fully ended as of `nowIso`. A quarter
// still in progress is never the default target: its filing count is
// structurally partial, and publishing it as a period snapshot would
// understate the period. (On 2026-12-28 this returns 2026 third_quarter;
// 2026 fourth_quarter becomes the target on 2027-01-01, and even then the
// snapshot records retrieval date so late/amended filings remain visible
// as revisions rather than silent edits.)
export function latestCompletePeriod(nowIso) {
  const now = new Date(nowIso);
  if (Number.isNaN(now.getTime())) throw new Error(`invalid date: ${nowIso}`);
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth(); // 0-based
  if (month <= 2) return { filingYear: year - 1, filingPeriod: "fourth_quarter" };
  if (month <= 5) return { filingYear: year, filingPeriod: "first_quarter" };
  if (month <= 8) return { filingYear: year, filingPeriod: "second_quarter" };
  return { filingYear: year, filingPeriod: "third_quarter" };
}

export function buildLdaFilingsUrl({ filingYear, filingPeriod, page = 1, pageSize = 25 }) {
  const period = normalizePeriod(filingPeriod);
  if (!period) throw new Error(`unknown filing period: ${filingPeriod}`);
  if (!Number.isInteger(filingYear) || filingYear < 1999 || filingYear > 2100) {
    throw new Error(`filing year out of range: ${filingYear}`);
  }
  if (!Number.isInteger(page) || page < 1) throw new Error(`page must be a positive integer: ${page}`);
  if (!Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) {
    throw new Error(`page size must be 1-100: ${pageSize}`);
  }
  const url = new URL(LDA_API_BASE);
  url.searchParams.set("filing_year", String(filingYear));
  url.searchParams.set("filing_period", period);
  url.searchParams.set("page", String(page));
  url.searchParams.set("page_size", String(pageSize));
  url.searchParams.set("ordering", "-dt_posted");
  return url.toString();
}

// LDA reports income (lobbying firms) and expenses (self-filers) as decimal
// strings or null. Null means no amount was reported on that filing; it is
// preserved as null, never coerced to 0.
export function parseAmount(raw, fieldName = "amount") {
  if (raw === null || raw === undefined || raw === "") return null;
  const value = typeof raw === "number" ? raw : Number(String(raw).trim());
  if (!Number.isFinite(value)) {
    throw new Error(`${fieldName} is not a finite number: ${JSON.stringify(raw)}`);
  }
  if (value < 0) throw new Error(`${fieldName} is negative: ${value}`);
  return Math.round(value * 100) / 100;
}

function requireNonEmptyString(value, fieldName) {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`filing is missing required field "${fieldName}"`);
  }
  return value.trim();
}

function optionalId(value) {
  return Number.isInteger(value) ? value : null;
}

// Normalize one raw LDA filing object into a snapshot row. Throws on any
// shape the producer does not understand — a schema shift must stop the
// refresh, not slip through as quietly wrong rows.
export function normalizeFiling(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("filing is not an object");
  }
  const filingUuid = requireNonEmptyString(raw.filing_uuid, "filing_uuid");
  const dtPosted = requireNonEmptyString(raw.dt_posted, "dt_posted");
  const posted = new Date(dtPosted);
  if (Number.isNaN(posted.getTime())) throw new Error(`dt_posted is not a valid date: ${dtPosted}`);
  const date = posted.toISOString().slice(0, 10);

  if (!Number.isInteger(raw.filing_year)) {
    throw new Error(`filing_year is not an integer: ${JSON.stringify(raw.filing_year)}`);
  }
  const filingPeriod = normalizePeriod(raw.filing_period);
  if (!filingPeriod) throw new Error(`unknown filing_period: ${JSON.stringify(raw.filing_period)}`);

  const registrantName = requireNonEmptyString(raw.registrant?.name, "registrant.name");
  const clientName = requireNonEmptyString(raw.client?.name, "client.name");

  const income = parseAmount(raw.income, "income");
  const expenses = parseAmount(raw.expenses, "expenses");
  if (income !== null && expenses !== null) {
    // LDA filings report one or the other. Both present means the schema or
    // our understanding of it changed; refuse rather than guess which counts.
    throw new Error(`filing ${filingUuid} reports both income and expenses; refusing to guess`);
  }
  const amount = income !== null ? income : expenses;
  const amountKind = income !== null ? "income" : expenses !== null ? "expenses" : null;

  let documentUrl = null;
  if (raw.filing_document_url !== null && raw.filing_document_url !== undefined && raw.filing_document_url !== "") {
    documentUrl = requireNonEmptyString(raw.filing_document_url, "filing_document_url");
    if (!documentUrl.startsWith("https://lda.gov/")) {
      throw new Error(`filing_document_url is not an lda.gov URL: ${documentUrl}`);
    }
  }

  return {
    id: filingUuid,
    date,
    dtPosted: posted.toISOString(),
    amount,
    amountKind,
    income,
    expenses,
    registrantName,
    registrantId: optionalId(raw.registrant?.id),
    clientName,
    clientId: optionalId(raw.client?.id),
    filingYear: raw.filing_year,
    filingPeriod,
    filingType: typeof raw.filing_type === "string" ? raw.filing_type : null,
    filingTypeDisplay: typeof raw.filing_type_display === "string" ? raw.filing_type_display : null,
    documentUrl,
    sourceId: "lda-gov-filings",
  };
}

// Validate one paginated LDA API response envelope.
export function parseLdaPage(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new Error("LDA response is not an object (schema shifted?)");
  }
  if (!Array.isArray(payload.results)) {
    throw new Error("LDA response has no results array (schema shifted?)");
  }
  if (!Number.isInteger(payload.count) || payload.count < 0) {
    throw new Error(`LDA response count is not a non-negative integer: ${JSON.stringify(payload.count)}`);
  }
  const next = payload.next ?? null;
  if (next !== null && (typeof next !== "string" || !next.startsWith("https://lda.gov/"))) {
    throw new Error(`LDA response next link is not an lda.gov URL: ${JSON.stringify(next)}`);
  }
  return { count: payload.count, next, previous: payload.previous ?? null, results: payload.results };
}

// Fingerprint of the raw filing shape, so a future schema shift is a
// detectable event instead of a silent change in what rows mean.
export function schemaFingerprint(rawFiling) {
  if (!rawFiling || typeof rawFiling !== "object") return null;
  const keys = Object.keys(rawFiling).sort();
  return `sha256:${createHash("sha256").update(keys.join("\n")).digest("hex").slice(0, 16)}`;
}

export function snapshotRevision(rows) {
  return `sha256:${createHash("sha256").update(JSON.stringify(rows)).digest("hex").slice(0, 16)}`;
}

// Build a candidate snapshot from fetched LDA pages. The candidate records
// whether pagination was complete; an incomplete candidate is built (so a
// dry run can report exactly how far it got) but validation rejects it, so
// it can never replace the last good snapshot.
//
// Amount totals are sums of amounts as filed in the fetched set, including
// amendments as separate filings. They are NOT a deduplicated lobbying
// total and must not be presented as one; downstream aggregation decides
// how amendments/terminations count, using filingType on each row.
export function buildCandidateSnapshot({ pages, retrievedAt, filingYear, filingPeriod, sourceUrl }) {
  const period = normalizePeriod(filingPeriod);
  if (!period) throw new Error(`unknown filing period: ${filingPeriod}`);
  if (!Array.isArray(pages) || pages.length === 0) throw new Error("no LDA pages supplied");
  const retrieved = new Date(retrievedAt);
  if (Number.isNaN(retrieved.getTime())) throw new Error(`invalid retrievedAt: ${retrievedAt}`);

  const parsedPages = pages.map((p, i) => {
    try {
      return parseLdaPage(p);
    } catch (err) {
      throw new Error(`page ${i + 1}: ${err.message}`);
    }
  });

  const expectedCount = parsedPages[0].count;
  for (const [i, page] of parsedPages.entries()) {
    if (page.count !== expectedCount) {
      throw new Error(
        `LDA count changed mid-pagination: page 1 says ${expectedCount}, page ${i + 1} says ${page.count}; refusing a moving target`,
      );
    }
  }

  const fetchedCount = parsedPages.reduce((sum, p) => sum + p.results.length, 0);
  const lastPage = parsedPages[parsedPages.length - 1];
  const complete = fetchedCount >= expectedCount && lastPage.next === null;

  const byId = new Map();
  let duplicatesDropped = 0;
  for (const page of parsedPages) {
    for (const raw of page.results) {
      const row = normalizeFiling(raw);
      if (row.filingYear !== filingYear || row.filingPeriod !== period) {
        throw new Error(
          `filing ${row.id} is ${row.filingYear}/${row.filingPeriod}, outside requested scope ${filingYear}/${period}`,
        );
      }
      const existing = byId.get(row.id);
      if (existing) {
        if (JSON.stringify(existing) !== JSON.stringify(row)) {
          throw new Error(`conflicting duplicate filing ${row.id}; refusing to pick a winner`);
        }
        duplicatesDropped += 1;
      } else {
        byId.set(row.id, row);
      }
    }
  }

  const rows = [...byId.values()].sort(
    (a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id),
  );
  const newestDate = rows.length > 0 ? rows[0].date : null;

  const totals = {
    totalReportedAmount: 0,
    rowsWithReportedAmount: 0,
    rowsWithoutReportedAmount: 0,
    income: { rows: 0, total: 0 },
    expenses: { rows: 0, total: 0 },
  };
  for (const row of rows) {
    if (row.amount === null) {
      totals.rowsWithoutReportedAmount += 1;
    } else {
      totals.rowsWithReportedAmount += 1;
      totals.totalReportedAmount += row.amount;
      totals[row.amountKind].rows += 1;
      totals[row.amountKind].total += row.amount;
    }
  }
  totals.totalReportedAmount = Math.round(totals.totalReportedAmount * 100) / 100;
  totals.income.total = Math.round(totals.income.total * 100) / 100;
  totals.expenses.total = Math.round(totals.expenses.total * 100) / 100;

  const firstRaw = parsedPages.find((p) => p.results.length > 0)?.results[0] ?? null;

  const byClient = new Map();
  for (const row of rows) {
    if (row.amount === null) continue;
    const cur = byClient.get(row.clientName) ?? { clientName: row.clientName, totalReportedAmount: 0, filings: 0 };
    cur.totalReportedAmount = Math.round((cur.totalReportedAmount + row.amount) * 100) / 100;
    cur.filings += 1;
    byClient.set(row.clientName, cur);
  }
  const topClientsAsFiled = [...byClient.values()]
    .sort((a, b) => b.totalReportedAmount - a.totalReportedAmount || a.clientName.localeCompare(b.clientName))
    .slice(0, 20);
  const revision = snapshotRevision(rows);
  const q = { first_quarter: "Q1", second_quarter: "Q2", third_quarter: "Q3", fourth_quarter: "Q4" }[period];
  return {
    schemaVersion: 2,
    snapshotType: LDA_SNAPSHOT_TYPE,
    datasetVersion: `LL-LDA-${filingYear}${q}-${retrieved.toISOString().slice(0,10).replaceAll("-","")}.${revision.slice(7,13)}`,
    source: {
      id: "lda-gov-filings",
      publisher: "U.S. Senate Office of Public Records (LDA.gov)",
      automation: "automated",
      url: sourceUrl ?? buildLdaFilingsUrl({ filingYear, filingPeriod: period }),
    },
    scope: { filingYear, filingPeriod: period, filingPeriodDisplay: periodLabel(period) },
    retrievedAt: retrieved.toISOString(),
    revision,
    schemaFingerprint: schemaFingerprint(firstRaw),
    complete,
    expectedCount,
    fetchedCount,
    duplicatesDropped,
    newestDate,
    totals,
    manualSources: manualSourceReport(),
    topClientsAsFiled,
    rows,
  };
}

// Typed baseline classification. The legacy data/last-good-snapshot.json in
// the repo holds 7 source-registry records, NOT LDA filings. Comparing an
// LDA candidate's row count against that file (7 x 5 = 35) would reject
// every real quarter. Only a snapshot explicitly typed lda-filings, from
// the LDA source, with LDA-shaped rows may act as a ratio/newest/schema
// baseline. Anything else is a first LDA ingestion: judged on completeness
// and internal consistency alone, loudly labeled, never silently compared.
export function classifyBaseline(lastGood) {
  if (!lastGood) return { kind: "none", isLdaBaseline: false, reason: "no baseline file; first LDA ingestion" };
  const rows = Array.isArray(lastGood.rows) ? lastGood.rows : [];
  const ldaShaped = rows.length > 0 && rows.every((r) => r && typeof r.id === "string" && typeof r.registrantName === "string" && typeof r.clientName === "string" && Number.isInteger(r.filingYear));
  if (lastGood.snapshotType === LDA_SNAPSHOT_TYPE && lastGood.source?.id === "lda-gov-filings" && ldaShaped) {
    return { kind: "lda-filings", isLdaBaseline: true, reason: `typed LDA baseline, ${rows.length} rows, scope ${lastGood.scope?.filingYear}/${lastGood.scope?.filingPeriod}` };
  }
  return { kind: "legacy-non-lda", isLdaBaseline: false, reason: `baseline is not a typed LDA filing snapshot (${rows.length} rows, snapshotType=${JSON.stringify(lastGood.snapshotType ?? null)}); treating as first LDA ingestion, ratio/newest/schema comparisons skipped` };
}

// The public app consumes THIS manifest, not the raw candidate. It is the
// atomic commit point: refresh writes candidate + LDA last-good first and
// the manifest last (temp file + rename each), so visitors either see the
// whole previous published dataset or the whole new one, never a mixture.
export function buildPublishedManifest(candidate) {
  if (!candidate || candidate.snapshotType !== LDA_SNAPSHOT_TYPE) throw new Error("published manifest requires a typed lda-filings candidate");
  return {
    manifestType: PUBLISHED_MANIFEST_TYPE,
    schemaVersion: 1,
    status: "lda-refresh-published",
    datasetVersion: candidate.datasetVersion,
    retrievedAt: candidate.retrievedAt,
    scope: candidate.scope,
    rowCount: candidate.rows.length,
    expectedCount: candidate.expectedCount,
    newestDate: candidate.newestDate,
    revision: candidate.revision,
    schemaFingerprint: candidate.schemaFingerprint,
    totals: candidate.totals,
    totalsSemantics: "Sums of amounts as filed, amendments included as separate filings; not a deduplicated lobbying total.",
    topClientsAsFiled: candidate.topClientsAsFiled ?? [],
    snapshotPath: "data/lda-last-good-snapshot.json",
    manualSources: candidate.manualSources,
  };
}

// Sanity gate. Every error here keeps the last good snapshot live.
export function validateCandidateSnapshot(candidate, lastGood, opts = {}) {
  const {
    now = new Date().toISOString(),
    maxRowDropRatio = 0.5,
    maxRowSpikeRatio = 5,
    futureToleranceDays = 1,
    expectedScope = null,
    expectedSchemaFingerprint = null,
  } = opts;
  const errors = [];
  const warnings = [];

  if (!candidate || typeof candidate !== "object" || !Array.isArray(candidate.rows)) {
    return { ok: false, errors: ["candidate snapshot has no rows array"], warnings };
  }
  for (const forbidden of ["apiKey", "authorization", "token"]) {
    if (Object.hasOwn(candidate, forbidden)) {
      errors.push(`candidate snapshot carries a credential field "${forbidden}"; refusing to store it`);
    }
  }
  if (candidate.rows.length === 0) errors.push("candidate snapshot is empty (0 rows)");
  if (candidate.snapshotType !== LDA_SNAPSHOT_TYPE) errors.push(`candidate snapshotType must be "${LDA_SNAPSHOT_TYPE}", got ${JSON.stringify(candidate.snapshotType ?? null)}`);

  if (candidate.complete !== true) {
    errors.push(
      `pagination incomplete: fetched ${candidate.fetchedCount ?? "?"} of ${candidate.expectedCount ?? "?"} filings; a partial period must not become the snapshot`,
    );
  }
  if (
    Number.isInteger(candidate.expectedCount) &&
    Number.isInteger(candidate.fetchedCount) &&
    candidate.fetchedCount < candidate.expectedCount
  ) {
    errors.push(`fetchedCount ${candidate.fetchedCount} < expectedCount ${candidate.expectedCount}`);
  }

  const retrieved = Date.parse(candidate.retrievedAt);
  if (Number.isNaN(retrieved)) {
    errors.push(`retrievedAt is not a valid date: ${JSON.stringify(candidate.retrievedAt)}`);
  } else if (retrieved > Date.parse(now) + futureToleranceDays * 86400000) {
    errors.push(`retrievedAt ${candidate.retrievedAt} is in the future`);
  }

  if (expectedScope) {
    if (
      candidate.scope?.filingYear !== expectedScope.filingYear ||
      candidate.scope?.filingPeriod !== expectedScope.filingPeriod
    ) {
      errors.push(
        `scope mismatch: candidate is ${candidate.scope?.filingYear}/${candidate.scope?.filingPeriod}, expected ${expectedScope.filingYear}/${expectedScope.filingPeriod}`,
      );
    }
  }

  if (
    expectedSchemaFingerprint &&
    candidate.schemaFingerprint &&
    candidate.schemaFingerprint !== expectedSchemaFingerprint
  ) {
    errors.push("schema fingerprint mismatch: LDA filing shape shifted; parser review required before swap");
  }

  const seen = new Set();
  let missingDocumentUrl = 0;
  for (const row of candidate.rows) {
    if (!row.id || seen.has(row.id)) errors.push(`duplicate or missing row id: ${JSON.stringify(row.id)}`);
    seen.add(row.id);
    for (const field of ["date", "registrantName", "clientName"]) {
      if (!row[field]) errors.push(`row ${row.id ?? "?"} missing required field "${field}"`);
    }
    if (row.amount !== null && row.amount !== undefined) {
      if (!Number.isFinite(row.amount) || row.amount < 0) {
        errors.push(`row ${row.id} has invalid amount: ${JSON.stringify(row.amount)}`);
      }
      if (row.amountKind !== "income" && row.amountKind !== "expenses") {
        errors.push(`row ${row.id} has amount without a valid amountKind`);
      }
    }
    if (!row.documentUrl) missingDocumentUrl += 1;
    if (candidate.scope && (row.filingYear !== candidate.scope.filingYear || row.filingPeriod !== candidate.scope.filingPeriod)) {
      errors.push(`row ${row.id} is outside candidate scope`);
    }
  }
  if (missingDocumentUrl > 0) {
    warnings.push(`${missingDocumentUrl} rows have no filing document URL`);
  }

  const dates = candidate.rows.map((r) => r.date).filter(Boolean).sort();
  if (dates.length > 0) {
    const newest = dates[dates.length - 1];
    if (candidate.newestDate !== newest) {
      errors.push(`newestDate ${JSON.stringify(candidate.newestDate)} does not match rows (newest ${newest})`);
    }
    if (Date.parse(newest) > Date.parse(now) + futureToleranceDays * 86400000) {
      errors.push(`newest record date ${newest} is in the future`);
    }
    if (classifyBaseline(lastGood).isLdaBaseline && lastGood?.newestDate && newest < lastGood.newestDate) {
      errors.push(`coverage moved backwards: newest ${newest} < last good ${lastGood.newestDate}`);
    }
  }

  if (candidate.revision && candidate.revision !== snapshotRevision(candidate.rows)) {
    errors.push("revision does not match row content; snapshot was altered after build");
  }

  const baseline = classifyBaseline(lastGood);
  if (!baseline.isLdaBaseline) warnings.push(`first LDA ingestion: ${baseline.reason}`);
  if (baseline.isLdaBaseline && candidate.rows.length > 0) {
    const ratio = candidate.rows.length / lastGood.rows.length;
    if (ratio < 1 - maxRowDropRatio) {
      errors.push(
        `row count collapsed: ${candidate.rows.length} vs last good ${lastGood.rows.length} (partial/rate-limited response suspected)`,
      );
    }
    if (ratio > maxRowSpikeRatio) {
      errors.push(
        `row count spiked: ${candidate.rows.length} vs last good ${lastGood.rows.length} (duplicate merge suspected)`,
      );
    }
  }

  // Deduplicate repeated per-row errors so the failure message stays readable.
  const uniqueErrors = [...new Set(errors)];
  return { ok: uniqueErrors.length === 0, errors: uniqueErrors, warnings };
}

export function decideRefresh(candidate, lastGood, opts = {}) {
  const verdict = validateCandidateSnapshot(candidate, lastGood, opts);
  if (!verdict.ok) {
    return {
      action: "keep-last-good",
      failLoudly: true,
      snapshot: lastGood ?? null,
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
    message:
      `snapshot accepted: ${candidate.rows.length} rows, ` +
      `${candidate.scope.filingYear} ${candidate.scope.filingPeriod}, ` +
      `newest ${candidate.newestDate ?? "n/a"}, revision ${candidate.revision}`,
  };
}

// Offline fixture format: either a single LDA page envelope, or
// { "pages": [ <envelope>, ... ] }. Fixtures are synthetic test data and
// must be labeled as such wherever they are stored; this parser only
// checks the envelope shape, the same as the live path.
export function parseOfflineFixture(text) {
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch (err) {
    throw new Error(`offline fixture is not valid JSON: ${err.message}`);
  }
  if (parsed && Array.isArray(parsed.pages)) {
    if (parsed.pages.length === 0) throw new Error("offline fixture has an empty pages array");
    return parsed.pages;
  }
  if (parsed && Array.isArray(parsed.results)) return [parsed];
  throw new Error('offline fixture must be an LDA page envelope or { "pages": [...] }');
}

const VALUE_FLAGS = new Set([
  "--offline-fixture",
  "--year",
  "--period",
  "--max-pages",
  "--page-size",
  "--candidate-out",
  "--last-good",
  "--manifest-out",
]);

// Strict argument parsing: an unknown flag is an error, not something to
// ignore — a typo'd flag in CI must fail loudly instead of silently
// running a different refresh than the one that was asked for.
export function parseRefreshArgs(argv, nowIso = new Date().toISOString()) {
  const target = latestCompletePeriod(nowIso);
  const opts = {
    dryRun: false,
    offlineFixture: null,
    filingYear: target.filingYear,
    filingPeriod: target.filingPeriod,
    maxPages: 1500,
    pageSize: null, // CLI picks by auth mode: 25 anonymous, 100 with a key
    candidateOut: null,
    lastGoodPath: null,
    manifestOut: null,
    // Explicit human sign-off after reviewing an LDA schema-fingerprint
    // change. Without it, a fingerprint mismatch blocks the swap.
    acceptSchemaChange: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--dry-run") opts.dryRun = true;
    else if (arg === "--accept-schema-change") opts.acceptSchemaChange = true;
    else if (arg === "--help" || arg === "-h") opts.help = true;
    else if (VALUE_FLAGS.has(arg)) {
      const value = argv[i + 1];
      if (value === undefined || value.startsWith("--")) {
        throw new Error(`flag ${arg} requires a value`);
      }
      i += 1;
      if (arg === "--offline-fixture") opts.offlineFixture = value;
      else if (arg === "--candidate-out") opts.candidateOut = value;
      else if (arg === "--last-good") opts.lastGoodPath = value;
      else if (arg === "--manifest-out") opts.manifestOut = value;
      else if (arg === "--year") {
        const year = Number(value);
        const currentYear = new Date(nowIso).getUTCFullYear();
        if (!Number.isInteger(year) || year < 1999 || year > currentYear) {
          throw new Error(`--year must be 1999-${currentYear}: ${value}`);
        }
        opts.filingYear = year;
      } else if (arg === "--period") {
        const period = normalizePeriod(value);
        if (!period) {
          throw new Error(`--period must be one of ${LDA_PERIODS.join(", ")} (or q1-q4): ${value}`);
        }
        opts.filingPeriod = period;
      } else if (arg === "--max-pages") {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1) throw new Error(`--max-pages must be a positive integer: ${value}`);
        opts.maxPages = n;
      } else if (arg === "--page-size") {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > 100) throw new Error(`--page-size must be 1-100: ${value}`);
        opts.pageSize = n;
      }
    } else {
      throw new Error(`unknown argument: ${arg} (run with --help)`);
    }
  }
  return opts;
}

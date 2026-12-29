// Tests for the Lobby Lens refresh producer.
// All filings below are SYNTHETIC test fixtures invented for this suite.
// They are not real LDA filings and must never be presented as data.
import assert from "node:assert/strict";
import test from "node:test";
import {
  MANUAL_SOURCES,
  buildCandidateSnapshot,
  buildLdaFilingsUrl,
  decideRefresh,
  latestCompletePeriod,
  manualSourceReport,
  normalizeFiling,
  parseAmount,
  parseLdaPage,
  parseOfflineFixture,
  parseRefreshArgs,
  snapshotRevision,
  validateCandidateSnapshot,
} from "../src/refresh-producer.mjs";

const NOW = "2026-12-28T12:00:00.000Z";

function syntheticFiling(overrides = {}) {
  return {
    filing_uuid: "synthetic-0001",
    filing_type: "Q3",
    filing_type_display: "3rd Quarter - Report",
    filing_year: 2026,
    filing_period: "third_quarter",
    filing_period_display: "3rd Quarter (July 1 - Sep 30)",
    filing_document_url: "https://lda.gov/filings/public/filing/synthetic-0001/print/",
    income: "10000.00",
    expenses: null,
    dt_posted: "2026-10-20T09:00:00-04:00",
    registrant: { id: 111, name: "SYNTHETIC REGISTRANT LLC" },
    client: { id: 222, name: "SYNTHETIC CLIENT INC" },
    ...overrides,
  };
}

function syntheticPage(filings, { count = filings.length, next = null } = {}) {
  return { count, next, previous: null, results: filings };
}

function syntheticFilings(n, overrides = {}) {
  return Array.from({ length: n }, (_, i) =>
    syntheticFiling({
      filing_uuid: `synthetic-${String(i + 1).padStart(4, "0")}`,
      filing_document_url: `https://lda.gov/filings/public/filing/synthetic-${i + 1}/print/`,
      ...overrides,
    }),
  );
}

function buildCandidate(pages, overrides = {}) {
  return buildCandidateSnapshot({
    pages,
    retrievedAt: NOW,
    filingYear: 2026,
    filingPeriod: "third_quarter",
    ...overrides,
  });
}

test("latestCompletePeriod never targets a quarter still in progress", () => {
  assert.deepEqual(latestCompletePeriod("2026-12-28T12:00:00Z"), {
    filingYear: 2026,
    filingPeriod: "third_quarter",
  });
  assert.deepEqual(latestCompletePeriod("2027-01-15T12:00:00Z"), {
    filingYear: 2026,
    filingPeriod: "fourth_quarter",
  });
  assert.deepEqual(latestCompletePeriod("2026-04-01T00:00:00Z"), {
    filingYear: 2026,
    filingPeriod: "first_quarter",
  });
  assert.deepEqual(latestCompletePeriod("2026-03-31T23:59:59Z"), {
    filingYear: 2025,
    filingPeriod: "fourth_quarter",
  });
});

test("buildLdaFilingsUrl targets the official LDA.gov filings endpoint", () => {
  const url = new URL(
    buildLdaFilingsUrl({ filingYear: 2026, filingPeriod: "third_quarter", page: 2, pageSize: 25 }),
  );
  assert.equal(url.origin + url.pathname, "https://lda.gov/api/v1/filings/");
  assert.equal(url.searchParams.get("filing_year"), "2026");
  assert.equal(url.searchParams.get("filing_period"), "third_quarter");
  assert.equal(url.searchParams.get("page"), "2");
  assert.throws(() => buildLdaFilingsUrl({ filingYear: 2026, filingPeriod: "fifth_quarter" }));
  assert.throws(() => buildLdaFilingsUrl({ filingYear: 1990, filingPeriod: "q1" }));
});

test("parseAmount preserves null and rejects garbage and negatives", () => {
  assert.equal(parseAmount(null), null);
  assert.equal(parseAmount(undefined), null);
  assert.equal(parseAmount(""), null);
  assert.equal(parseAmount("20000.00"), 20000);
  assert.equal(parseAmount(1234.567), 1234.57);
  assert.throws(() => parseAmount("not-a-number"), /not a finite number/);
  assert.throws(() => parseAmount("-5.00"), /negative/);
});

test("normalizeFiling maps income, expenses, and no-amount filings honestly", () => {
  const incomeRow = normalizeFiling(syntheticFiling());
  assert.equal(incomeRow.amount, 10000);
  assert.equal(incomeRow.amountKind, "income");
  assert.equal(incomeRow.date, "2026-10-20");
  assert.equal(incomeRow.registrantName, "SYNTHETIC REGISTRANT LLC");
  assert.equal(incomeRow.sourceId, "lda-gov-filings");

  const expenseRow = normalizeFiling(syntheticFiling({ income: null, expenses: "7500.50" }));
  assert.equal(expenseRow.amount, 7500.5);
  assert.equal(expenseRow.amountKind, "expenses");

  const noAmountRow = normalizeFiling(
    syntheticFiling({ income: null, expenses: null, filing_type: "Q3Y" }),
  );
  assert.equal(noAmountRow.amount, null); // never rewritten as $0
  assert.equal(noAmountRow.amountKind, null);
});

test("normalizeFiling refuses schema surprises instead of guessing", () => {
  assert.throws(
    () => normalizeFiling(syntheticFiling({ expenses: "1.00" })),
    /both income and expenses/,
  );
  assert.throws(() => normalizeFiling(syntheticFiling({ client: {} })), /client\.name/);
  assert.throws(() => normalizeFiling(syntheticFiling({ filing_uuid: "" })), /filing_uuid/);
  assert.throws(
    () => normalizeFiling(syntheticFiling({ filing_document_url: "https://example.com/x" })),
    /not an lda\.gov URL/,
  );
  assert.throws(
    () => normalizeFiling(syntheticFiling({ filing_period: "mid_year" })),
    /unknown filing_period/,
  );
});

test("parseLdaPage rejects shifted envelopes", () => {
  assert.equal(parseLdaPage(syntheticPage([])).count, 0);
  assert.throws(() => parseLdaPage({ data: [] }), /no results array/);
  assert.throws(() => parseLdaPage({ count: "many", results: [] }), /count/);
  assert.throws(
    () => parseLdaPage(syntheticPage([], { next: "https://example.com/page2" })),
    /next link/,
  );
});

test("buildCandidateSnapshot totals amounts as filed and stamps provenance", () => {
  const candidate = buildCandidate([
    syntheticPage([
      syntheticFiling(),
      syntheticFiling({
        filing_uuid: "synthetic-0002",
        income: null,
        expenses: "2500.00",
        dt_posted: "2026-10-21T09:00:00-04:00",
      }),
      syntheticFiling({ filing_uuid: "synthetic-0003", income: null, expenses: null }),
    ]),
  ]);
  assert.equal(candidate.complete, true);
  assert.equal(candidate.rows.length, 3);
  assert.equal(candidate.newestDate, "2026-10-21");
  assert.equal(candidate.totals.totalReportedAmount, 12500);
  assert.equal(candidate.totals.rowsWithReportedAmount, 2);
  assert.equal(candidate.totals.rowsWithoutReportedAmount, 1);
  assert.equal(candidate.totals.income.total, 10000);
  assert.equal(candidate.totals.expenses.total, 2500);
  assert.equal(candidate.scope.filingPeriodDisplay, "3rd Quarter (July 1 - Sep 30)");
  assert.equal(candidate.retrievedAt, NOW);
  assert.match(candidate.revision, /^sha256:[0-9a-f]{16}$/);
  assert.match(candidate.schemaFingerprint, /^sha256:[0-9a-f]{16}$/);
  assert.ok(candidate.manualSources.every((s) => s.automation === "manual"));
});

test("buildCandidateSnapshot marks truncated pagination incomplete", () => {
  const truncated = buildCandidate([
    syntheticPage(syntheticFilings(2), {
      count: 27514,
      next: "https://lda.gov/api/v1/filings/?page=2",
    }),
  ]);
  assert.equal(truncated.complete, false);
  assert.equal(truncated.fetchedCount, 2);
  assert.equal(truncated.expectedCount, 27514);

  const verdict = validateCandidateSnapshot(truncated, null, { now: NOW });
  assert.equal(verdict.ok, false);
  assert.ok(verdict.errors.some((e) => e.includes("pagination incomplete")));
});

test("buildCandidateSnapshot refuses moving counts, conflicts, and out-of-scope rows", () => {
  assert.throws(
    () =>
      buildCandidate([
        syntheticPage(syntheticFilings(1), { count: 2, next: "https://lda.gov/api/v1/filings/?page=2" }),
        syntheticPage(syntheticFilings(1), { count: 3 }),
      ]),
    /count changed mid-pagination/,
  );
  assert.throws(
    () =>
      buildCandidate([
        syntheticPage([
          syntheticFiling(),
          syntheticFiling({ income: "99999.00" }), // same uuid, different content
        ]),
      ]),
    /conflicting duplicate/,
  );
  assert.throws(
    () => buildCandidate([syntheticPage([syntheticFiling({ filing_year: 2025 })])]),
    /outside requested scope/,
  );
});

test("identical duplicates are dropped once and counted", () => {
  const candidate = buildCandidate([
    syntheticPage([syntheticFiling(), syntheticFiling()], { count: 2 }),
  ]);
  assert.equal(candidate.rows.length, 1);
  assert.equal(candidate.duplicatesDropped, 1);
});

test("a complete, sane candidate validates clean", () => {
  const candidate = buildCandidate([syntheticPage(syntheticFilings(10))]);
  const verdict = validateCandidateSnapshot(candidate, null, {
    now: NOW,
    expectedScope: { filingYear: 2026, filingPeriod: "third_quarter" },
  });
  assert.equal(verdict.ok, true);
  assert.deepEqual(verdict.errors, []);
  assert.ok(verdict.warnings.some((w) => w.includes("first LDA ingestion")));
});

test("validation rejects empty, future-dated, tampered, and credential-carrying candidates", () => {
  const empty = buildCandidate([syntheticPage([])]);
  assert.ok(
    validateCandidateSnapshot(empty, null, { now: NOW }).errors.some((e) => e.includes("empty")),
  );

  const future = buildCandidate([
    syntheticPage([syntheticFiling({ dt_posted: "2027-06-01T09:00:00-04:00" })]),
  ]);
  assert.ok(
    validateCandidateSnapshot(future, null, { now: NOW }).errors.some((e) =>
      e.includes("in the future"),
    ),
  );

  const tampered = buildCandidate([syntheticPage(syntheticFilings(3))]);
  tampered.rows[0].amount = 1; // content no longer matches revision
  assert.ok(
    validateCandidateSnapshot(tampered, null, { now: NOW }).errors.some((e) =>
      e.includes("revision does not match"),
    ),
  );

  const credentialed = buildCandidate([syntheticPage(syntheticFilings(3))]);
  credentialed.apiKey = "synthetic-not-a-real-key";
  assert.ok(
    validateCandidateSnapshot(credentialed, null, { now: NOW }).errors.some((e) =>
      e.includes("credential field"),
    ),
  );
});

test("validation rejects row-count collapse and spike versus last good", () => {
  const candidate = buildCandidate([syntheticPage(syntheticFilings(10))]);

  const bigLastGood = buildCandidate([syntheticPage(syntheticFilings(100))]);
  assert.ok(
    validateCandidateSnapshot(candidate, bigLastGood, { now: NOW }).errors.some((e) =>
      e.includes("row count collapsed"),
    ),
  );

  const tinyLastGood = buildCandidate([syntheticPage(syntheticFilings(1))]);
  assert.ok(
    validateCandidateSnapshot(candidate, tinyLastGood, { now: NOW }).errors.some((e) =>
      e.includes("row count spiked"),
    ),
  );

  const newerLastGood = buildCandidate([syntheticPage(syntheticFilings(10))]);
  newerLastGood.newestDate = "2026-12-01";
  assert.ok(
    validateCandidateSnapshot(candidate, newerLastGood, { now: NOW }).errors.some((e) =>
      e.includes("coverage moved backwards"),
    ),
  );
});

test("validation rejects scope and schema-fingerprint mismatches", () => {
  const candidate = buildCandidate([syntheticPage(syntheticFilings(3))]);
  assert.ok(
    validateCandidateSnapshot(candidate, null, {
      now: NOW,
      expectedScope: { filingYear: 2026, filingPeriod: "fourth_quarter" },
    }).errors.some((e) => e.includes("scope mismatch")),
  );
  assert.ok(
    validateCandidateSnapshot(candidate, null, {
      now: NOW,
      expectedSchemaFingerprint: "sha256:0000000000000000",
    }).errors.some((e) => e.includes("schema fingerprint mismatch")),
  );
});

test("decideRefresh keeps last good untouched on any failure", () => {
  const lastGood = buildCandidate([syntheticPage(syntheticFilings(10))]);
  const badCandidate = buildCandidate([
    syntheticPage(syntheticFilings(1), {
      count: 5000,
      next: "https://lda.gov/api/v1/filings/?page=2",
    }),
  ]);
  const decision = decideRefresh(badCandidate, lastGood, { now: NOW });
  assert.equal(decision.action, "keep-last-good");
  assert.equal(decision.failLoudly, true);
  assert.equal(decision.snapshot, lastGood); // same object, never overwritten
  assert.match(decision.message, /REFUSING snapshot swap/);

  const goodDecision = decideRefresh(lastGood, null, { now: NOW });
  assert.equal(goodDecision.action, "swap-in-candidate");
  assert.equal(goodDecision.failLoudly, false);
});

test("manual sources are labeled manual, never automated", () => {
  const ids = MANUAL_SOURCES.map((s) => s.id);
  for (const required of ["fec", "opensecrets", "nj-elec", "house-clerk"]) {
    assert.ok(ids.includes(required), `${required} must be listed as a manual source`);
  }
  assert.ok(MANUAL_SOURCES.every((s) => s.automation === "manual"));
  assert.ok(manualSourceReport().every((s) => s.status === "manual-review-required"));
});

test("parseOfflineFixture accepts an envelope or a pages bundle, rejects garbage", () => {
  assert.equal(parseOfflineFixture(JSON.stringify(syntheticPage([]))).length, 1);
  assert.equal(
    parseOfflineFixture(JSON.stringify({ pages: [syntheticPage([]), syntheticPage([])] })).length,
    2,
  );
  assert.throws(() => parseOfflineFixture("not json"), /not valid JSON/);
  assert.throws(() => parseOfflineFixture(JSON.stringify({ hello: "world" })), /must be an LDA page/);
  assert.throws(() => parseOfflineFixture(JSON.stringify({ pages: [] })), /empty pages/);
});

test("parseRefreshArgs defaults to the latest complete quarter and is strict", () => {
  const defaults = parseRefreshArgs([], NOW);
  assert.equal(defaults.filingYear, 2026);
  assert.equal(defaults.filingPeriod, "third_quarter");
  assert.equal(defaults.dryRun, false);

  const explicit = parseRefreshArgs(
    ["--dry-run", "--offline-fixture", "fixture.json", "--year", "2026", "--period", "q3", "--max-pages", "5"],
    NOW,
  );
  assert.equal(explicit.dryRun, true);
  assert.equal(explicit.offlineFixture, "fixture.json");
  assert.equal(explicit.filingPeriod, "third_quarter");
  assert.equal(explicit.maxPages, 5);

  assert.throws(() => parseRefreshArgs(["--force"], NOW), /unknown argument/);
  assert.throws(() => parseRefreshArgs(["--year"], NOW), /requires a value/);
  assert.throws(() => parseRefreshArgs(["--period", "q5"], NOW), /--period must be/);
  assert.throws(() => parseRefreshArgs(["--year", "2030"], NOW), /--year must be/);
  assert.throws(() => parseRefreshArgs(["--page-size", "500"], NOW), /--page-size must be/);
});

test("snapshotRevision is deterministic and content-sensitive", () => {
  const a = buildCandidate([syntheticPage(syntheticFilings(3))]);
  const b = buildCandidate([syntheticPage(syntheticFilings(3))]);
  assert.equal(a.revision, b.revision);
  assert.equal(snapshotRevision(a.rows), a.revision);

  const changed = buildCandidate([
    syntheticPage(syntheticFilings(3, { income: "10001.00" })),
  ]);
  assert.notEqual(changed.revision, a.revision);
});

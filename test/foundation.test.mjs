// Foundation regression: typed LDA baseline, first ingestion, atomic
// published manifest, public-page wiring, workflow alignment.
// Synthetic fixtures only; no network.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildCandidateSnapshot,
  buildPublishedManifest,
  classifyBaseline,
  validateCandidateSnapshot,
} from "../src/refresh-producer.mjs";

const NOW = "2026-12-28T12:00:00.000Z";
function filing(i, over = {}) {
  return {
    filing_uuid: `synthetic-uuid-${i}`,
    dt_posted: "2026-10-20T09:00:00-04:00",
    filing_year: 2026,
    filing_period: "third_quarter",
    filing_type: "Q3",
    filing_type_display: "3rd Quarter - Report",
    income: "10000.00",
    expenses: null,
    registrant: { id: 1, name: "Synthetic Registrant LLC" },
    client: { id: 2, name: `Synthetic Client ${i % 3}` },
    filing_document_url: "https://lda.gov/filings/public/filing/synthetic/",
    ...over,
  };
}
function candidate(n) {
  const results = Array.from({ length: n }, (_, i) => filing(i));
  return buildCandidateSnapshot({
    pages: [{ count: n, next: null, previous: null, results }],
    retrievedAt: NOW,
    filingYear: 2026,
    filingPeriod: "third_quarter",
  });
}
// The exact legacy trap from the audit: 7 source-registry rows.
const legacyRegistryBaseline = {
  note: "seeded source registry",
  seededAt: "2026-12-22",
  newestDate: "2026-12-22",
  rows: Array.from({ length: 7 }, (_, i) => ({ id: `source-${i}`, publisher: "Synthetic" })),
};

test("legacy 7-row registry baseline never rejects a real LDA quarter", () => {
  const c = candidate(500); // 500 >> 7*5=35, the old false-spike trap
  assert.equal(classifyBaseline(legacyRegistryBaseline).kind, "legacy-non-lda");
  const verdict = validateCandidateSnapshot(c, legacyRegistryBaseline, { now: NOW });
  assert.equal(verdict.ok, true, verdict.errors.join("; "));
  assert.ok(verdict.warnings.some((w) => w.includes("first LDA ingestion")));
});

test("typed LDA baseline still enforces collapse/spike gates", () => {
  const big = candidate(500);
  const small = candidate(10);
  assert.ok(validateCandidateSnapshot(small, big, { now: NOW }).errors.some((e) => e.includes("collapsed")));
  assert.ok(validateCandidateSnapshot(big, small, { now: NOW }).errors.some((e) => e.includes("spiked")));
  assert.equal(classifyBaseline(big).isLdaBaseline, true);
});

test("candidate is typed, versioned, and manifest is the public commit point", () => {
  const c = candidate(30);
  assert.equal(c.snapshotType, "lda-filings");
  assert.match(c.datasetVersion, /^LL-LDA-2026Q3-20261228\.[0-9a-f]{6}$/);
  const m = buildPublishedManifest(c);
  assert.equal(m.manifestType, "lobby-lens-published-dataset");
  assert.equal(m.status, "lda-refresh-published");
  assert.equal(m.datasetVersion, c.datasetVersion);
  assert.equal(m.retrievedAt, NOW);
  assert.equal(m.rowCount, 30);
  assert.ok(m.topClientsAsFiled.length >= 1);
  assert.match(m.totalsSemantics, /not a deduplicated/);
  assert.throws(() => buildPublishedManifest(legacyRegistryBaseline), /typed lda-filings/);
});

test("shipped manifest honestly says no LDA refresh has published yet", () => {
  const m = JSON.parse(readFileSync(new URL("../data/published-dataset.json", import.meta.url), "utf8"));
  assert.equal(m.manifestType, "lobby-lens-published-dataset");
  assert.equal(m.status, "manual-frozen-awaiting-first-lda-refresh");
  assert.equal(m.datasetVersion, "LL-2026Q3-20261228.1");
});

test("public page reads manifest with textContent and honest fallback", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.ok(html.includes('fetch("data/published-dataset.json"'));
  assert.ok(html.includes('id="lda-refresh-status"'));
  assert.ok(html.includes("No automated LDA refresh has published yet"));
  assert.ok(!html.includes("muse.ai"));
});

test("workflow docs match producer: typed paths, manifest last, manual labeled", () => {
  const wf = readFileSync(new URL("../.github/workflows/data-refresh.yml", import.meta.url), "utf8");
  for (const needle of ["lda-last-good-snapshot.json", "published-dataset.json", "MANUAL", "LDA_API_KEY", "fail-closed"]) {
    assert.ok(wf.includes(needle), needle);
  }
  assert.ok(!wf.includes("planParse"), "stale gate-only architecture must not be described");
  const cli = readFileSync(new URL("../scripts/refresh.mjs", import.meta.url), "utf8");
  assert.ok(cli.indexOf("atomicWriteJson(manifestPath") > cli.indexOf("atomicWriteJson(lastGoodPath"), "manifest written last");
});

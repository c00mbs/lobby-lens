import { test } from "node:test";
import assert from "node:assert/strict";
import { hashContent, planParse, stampParsed, classifyFreshness, validateSnapshot, decideSnapshotSwap } from "../src/pipeline-guards.mjs";

const NOW = "2026-12-22T00:00:00Z";
const rows = (n, date = "2026-12-01") => Array.from({ length: n }, (_, i) => ({ id: i, date, amount: 100 }));

test("cache diff: unchanged downloads are skipped, changed/new are parsed", () => {
  const manifest = { fec: { hash: hashContent("same"), parsedAt: NOW }, lda: { hash: hashContent("old"), parsedAt: NOW } };
  const plan = planParse(manifest, [
    { sourceId: "fec", content: "same" },
    { sourceId: "lda", content: "new" },
    { sourceId: "nj-elec", content: "first" },
  ]);
  assert.deepEqual(plan.skipped.map((s) => s.sourceId), ["fec"]);
  assert.deepEqual(plan.toParse.map((s) => s.sourceId), ["lda", "nj-elec"]);
  const stamped = stampParsed(plan.nextManifest, "lda", NOW);
  assert.equal(stamped.lda.parsedAt, NOW);
});

test("stale flag distinguishes stale source from broken parser and schema shift", () => {
  const base = { now: NOW, cadenceDays: 30, lastSuccessfulParse: "2026-10-01T00:00:00Z", lastSourceUpdate: "2026-10-01T00:00:00Z" };
  assert.equal(classifyFreshness(base).status, "stale-source");
  assert.equal(classifyFreshness(base).owner, "source");
  assert.equal(classifyFreshness({ ...base, parserError: "NJ ELEC layout changed" }).status, "parser-broken");
  assert.equal(classifyFreshness({ ...base, parserError: "x" }).owner, "us");
  assert.equal(classifyFreshness({ ...base, schemaHash: "b", expectedSchemaHash: "a" }).status, "schema-shifted");
  assert.equal(classifyFreshness({ ...base, lastSuccessfulParse: "2026-12-20T00:00:00Z" }).status, "fresh");
});

test("row-count sanity: collapse and spike both refused, last good kept", () => {
  const lastGood = { rows: rows(1000), newestDate: "2026-12-01" };
  const partial = decideSnapshotSwap({ rows: rows(120) }, lastGood, { now: NOW });
  assert.equal(partial.action, "keep-last-good");
  assert.equal(partial.failLoudly, true);
  assert.equal(partial.snapshot, lastGood);
  const spike = decideSnapshotSwap({ rows: rows(9000) }, lastGood, { now: NOW });
  assert.equal(spike.action, "keep-last-good");
  const empty = decideSnapshotSwap({ rows: [] }, lastGood, { now: NOW });
  assert.equal(empty.action, "keep-last-good");
});

test("date sanity: future dates and backwards coverage refused", () => {
  const lastGood = { rows: rows(100), newestDate: "2026-12-01" };
  assert.equal(validateSnapshot({ rows: rows(100, "2027-06-01") }, lastGood, { now: NOW }).ok, false);
  assert.equal(validateSnapshot({ rows: rows(100, "2026-01-01") }, lastGood, { now: NOW }).ok, false);
});

test("required fields and schema hash enforced", () => {
  const bad = { rows: [{ id: 1, date: "2026-12-01" }], schemaHash: "b" };
  const v = validateSnapshot(bad, null, { now: NOW, requiredFields: ["amount"], expectedSchemaHash: "a" });
  assert.equal(v.ok, false);
  assert.equal(v.errors.length, 2);
});

test("healthy candidate swaps in", () => {
  const lastGood = { rows: rows(1000), newestDate: "2026-12-01" };
  const d = decideSnapshotSwap({ rows: rows(1050, "2026-12-15") }, lastGood, { now: NOW, requiredFields: ["amount"] });
  assert.equal(d.action, "swap-in-candidate");
  assert.equal(d.failLoudly, false);
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildChain, validateChainText } from "../src/evidence-chain.mjs";
import { validateSourceRecord, reproduceShare, freshness } from "../src/source-record.mjs";
import { parseRange, aggregateRanges, formatRange } from "../src/trade-range.mjs";
import { ANALYST_LABEL, classifyQuestion, refusalFor, validateModelAnswer, MANDATORY_LIMITS } from "../src/analyst.mjs";

const doc = (s) => ({ status: "documented", summary: s, sourceIds: ["src-1"] });

describe("evidence chains", () => {
  it("full chain grades A and still does not prove influence", () => {
    const c = buildChain({ money: doc("m"), access: doc("a"), policy: doc("p"), action: doc("v") });
    assert.equal(c.assessment.grade, "A");
    assert.equal(c.provesInfluence, false);
    assert.match(c.assessment.unproven, /unproven/);
  });
  it("unsourced documented link downgrades", () => {
    const c = buildChain({ money: { status: "documented", summary: "x", sourceIds: [] } });
    assert.equal(c.links.money.status, "partial");
    assert.equal(c.assessment.grade, "U");
  });
  it("causal language rejected", () => {
    assert.equal(validateChainText("the money bought her vote").ok, false);
    assert.equal(validateChainText("documented contribution; influence unproven").ok, true);
  });
});

describe("source records", () => {
  const rec = { id: "top20", publisher: "OpenSecrets", title: "Top clients 2024", url: "https://www.opensecrets.org/federal-lobbying/top-clients?year=2024", cycle: "2024", retrievedAt: "2026-12-21", cadenceDays: 365, calculation: { formula: "top20 / total * 100", inputs: [531.2, 4400] } };
  it("validates and reproduces 12.1%", () => {
    assert.equal(validateSourceRecord(rec).ok, true);
    assert.ok(Math.abs(reproduceShare(rec).percent - 12.07) < 0.05);
  });
  it("missing retrieval date is flagged, stale is labeled", () => {
    assert.equal(validateSourceRecord({ ...rec, retrievedAt: null }).ok, false);
    assert.equal(freshness(rec, new Date("2028-06-01")).status, "stale");
    assert.equal(freshness({ ...rec, retrievedAt: null }).status, "unknown");
  });
});

describe("trade ranges", () => {
  it("parses and aggregates with bounds, never exact", () => {
    const r = parseRange("$1M-$5M");
    assert.deepEqual([r.low, r.high, r.exact], [1e6, 5e6, false]);
    const agg = aggregateRanges([r, parseRange("$15K-$50K")]);
    assert.equal(agg.low, 1015000);
    assert.match(agg.label, /not an exact total/);
    assert.match(formatRange(r), /estimate, not the amount/);
  });
});

describe("analyst honesty", () => {
  it("label does not claim a live model", () => {
    assert.match(ANALYST_LABEL, /Rules-based/);
  });
  it("prediction and live questions refuse", () => {
    assert.ok(refusalFor(classifyQuestion("who will win next year")));
    assert.ok(refusalFor(classifyQuestion("latest total today")));
  });
  it("model gate requires retrieved citations and limits", () => {
    const good = { text: "Documented contribution.", citations: ["fec-x"], limits: [...MANDATORY_LIMITS] };
    assert.equal(validateModelAnswer(good, ["fec-x"]).ok, true);
    assert.equal(validateModelAnswer({ ...good, citations: ["nope"] }, ["fec-x"]).ok, false);
    assert.equal(validateModelAnswer({ ...good, limits: [] }, ["fec-x"]).ok, false);
  });
});

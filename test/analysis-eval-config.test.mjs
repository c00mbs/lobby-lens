import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { median, quantile, gini, labelWithBands, analyzeSpenders } from "../src/analysis.mjs";
import { runEval } from "../src/eval.mjs";
import { resolveConfig, DEFAULT_CONFIG } from "../src/config.mjs";

const readJson = (rel) => JSON.parse(readFileSync(new URL(rel, import.meta.url), "utf8"));

describe("descriptive statistics", () => {
  it("median and nearest-rank quantile", () => {
    assert.equal(median([3, 1, 2]), 2);
    assert.equal(median([1, 2, 3, 4]), 2.5);
    assert.equal(median([]), null);
    assert.equal(quantile([10, 20, 30, 40, 50, 60, 70, 80, 90, 100], 0.9), 90);
    assert.equal(quantile([1], 2), null);
  });
  it("Gini: equal amounts are 0, maximal skew approaches 1", () => {
    assert.equal(gini([100, 100, 100, 100]), 0);
    assert.ok(Math.abs(gini([0, 0, 0, 100]) - 0.75) < 1e-12);
    assert.equal(gini([]), null);
    assert.equal(gini([10, -1]), null);
    assert.equal(gini([0, 0]), null);
  });
  it("band labels honor configurable cutoffs and refuse null", () => {
    assert.equal(labelWithBands(1000), "unconcentrated");
    assert.equal(labelWithBands(2000), "moderately concentrated");
    assert.equal(labelWithBands(9000), "highly concentrated");
    assert.equal(labelWithBands(null), "cannot confirm");
    assert.equal(labelWithBands(2000, { unconcentratedBelow: 3000, highlyConcentratedAbove: 5000 }), "unconcentrated");
  });
});

describe("analyzeSpenders", () => {
  const records = [
    { name: "A", industry: "X", amount: 100, previousAmount: 100 },
    { name: "B", industry: "X", amount: 300, previousAmount: 100 },
    { name: "C", industry: "Y", amount: 600, previousAmount: 600 },
    { name: "bad", industry: "Y", amount: -5 },
    { name: "", industry: "Y", amount: 10 },
  ];
  it("excludes invalid records and counts them, never repairs them", () => {
    const r = analyzeSpenders(records);
    assert.equal(r.recordCount, 3);
    assert.equal(r.excludedCount, 2);
    assert.equal(r.total, 1000);
    assert.equal(r.median, 300);
    assert.equal(r.topShares[0].share.percent, 100); // top-5 of 3 records
  });
  it("flags period-change anomalies under the configured threshold", () => {
    const r = analyzeSpenders(records);
    const b = r.anomalies.find((a) => a.name === "B");
    assert.ok(b && b.flags.some((f) => /period change \+200\.0%/.test(f)));
    const strict = analyzeSpenders(records, {
      ...DEFAULT_CONFIG,
      analysis: { ...DEFAULT_CONFIG.analysis, yoyChangeThresholdPct: 500 },
    });
    assert.equal(strict.anomalies.find((a) => a.name === "B"), undefined);
  });
  it("returns null instead of inventing an analysis from nothing", () => {
    assert.equal(analyzeSpenders([]), null);
    assert.equal(analyzeSpenders([{ name: "x", amount: NaN }]), null);
    assert.equal(analyzeSpenders(null), null);
  });
  it("shipped sample dataset is fictional-labeled and analyzable", () => {
    const sample = readJson("../data/sample-spenders.json");
    assert.equal(sample.fictional, true);
    const r = analyzeSpenders(sample.records);
    assert.equal(r.recordCount, sample.records.length);
    assert.equal(r.excludedCount, 0);
    assert.ok(r.hhi > 0 && r.hhi <= 10000);
    assert.equal(r.industries.reduce((a, i) => a + i.count, 0), r.recordCount);
  });
});

describe("labeled evaluation set", () => {
  it("dataset is fictional-labeled with unique case ids", () => {
    const dataset = readJson("../eval/cases.json");
    assert.equal(dataset.fictional, true);
    const ids = [...dataset.matchCases, ...dataset.gradeCases, ...dataset.answerCases].map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length);
    assert.ok(ids.length >= 50);
  });
  it("evidence core conforms to every labeled case", () => {
    const r = runEval(readJson("../eval/cases.json"));
    assert.deepEqual(r.failures, []);
    assert.equal(r.passed, r.totalCases);
    assert.equal(r.match.precision, 1);
    assert.equal(r.match.recall, 1);
    assert.equal(r.grade.accuracy, 1);
    assert.equal(r.answer.precision, 1);
    assert.ok(r.match.refusalRate > 0); // refusal cases are actually exercised
    assert.ok(r.grade.refusalRate > 0);
  });
  it("a deliberately wrong label is reported as a failure, not hidden", () => {
    const dataset = readJson("../eval/cases.json");
    dataset.matchCases[0].expected = null;
    const r = runEval(dataset);
    assert.equal(r.failures.length, 1);
    assert.equal(r.failures[0].id, "m01");
  });
});

describe("configuration", () => {
  it("defaults resolve cleanly and match config.example.json", () => {
    const { config, errors } = resolveConfig({});
    assert.deepEqual(errors, []);
    assert.deepEqual(config, JSON.parse(JSON.stringify(DEFAULT_CONFIG)));
    const example = readJson("../config.example.json");
    const fromExample = resolveConfig(example);
    assert.deepEqual(fromExample.errors, []);
    assert.deepEqual(fromExample.config, config);
  });
  it("invalid values fail loudly with named errors", () => {
    const bad = resolveConfig({
      snapshot: { year: "2024" },
      analysis: { topN: [0], anomalyZThreshold: -1 },
      hhiBands: { unconcentratedBelow: 9000, highlyConcentratedAbove: 100 },
    });
    assert.equal(bad.config, null);
    assert.ok(bad.errors.length >= 4);
  });
  it("partial overrides merge over defaults", () => {
    const { config, errors } = resolveConfig({ analysis: { topN: [3] } });
    assert.deepEqual(errors, []);
    assert.deepEqual(config.analysis.topN, [3]);
    assert.equal(config.analysis.anomalyZThreshold, DEFAULT_CONFIG.analysis.anomalyZThreshold);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeName, exactMatch, buildIndex, exactMatchIndexed, share, formatShare, hhi,
  concentrationLabel, topShare, gradeEvidence, answerShare, LIMITS,
} from "../src/evidence.mjs";

// Fictional fixture amounts — arithmetic tests only, not filing data.
const records = [
  { name: "Acme Widgets, Inc.", amount: 300 },
  { name: "Beta Health LLC", amount: 100 },
  { name: "Gamma Energy", amount: 600 },
];

describe("exact matching", () => {
  it("normalizes case, punctuation, and corporate suffixes", () => {
    assert.equal(normalizeName("Acme Widgets, Inc."), "acme widgets");
    assert.equal(normalizeName("  BETA   health LLC "), "beta health");
  });
  it("matches exactly after normalization", () => {
    assert.equal(exactMatch(records, "acme widgets")?.amount, 300);
  });
  it("refuses substring and fuzzy matches", () => {
    assert.equal(exactMatch(records, "Acme"), null);
    assert.equal(exactMatch(records, "Acme Widget"), null);
    assert.equal(exactMatch(records, ""), null);
    assert.equal(exactMatch(null, "Acme Widgets"), null);
  });
  it("refuses ambiguous duplicate names", () => {
    const dup = [{ name: "Acme", amount: 1 }, { name: "Acme Inc", amount: 2 }];
    assert.equal(exactMatch(dup, "acme"), null);
  });
});

describe("indexed exact matching", () => {
  it("agrees with exactMatch, incl. ambiguity refusal", () => {
    const idx = buildIndex(records);
    assert.equal(exactMatchIndexed(idx, "beta health")?.amount, 100);
    assert.equal(exactMatchIndexed(idx, "Beta"), null);
    const dup = buildIndex([{ name: "Acme", amount: 1 }, { name: "Acme Inc", amount: 2 }]);
    assert.equal(exactMatchIndexed(dup, "acme"), null);
    assert.equal(exactMatchIndexed(null, "acme"), null);
  });
});

describe("share arithmetic keeps its denominator", () => {
  it("computes ratio and percent", () => {
    const s = share(300, 1000);
    assert.equal(s.ratio, 0.3);
    assert.equal(s.percent, 30);
    assert.match(formatShare(s), /\$300 of \$1,000 \(30\.0%\)/);
  });
  it("returns null instead of inventing a denominator", () => {
    assert.equal(share(300, 0), null);
    assert.equal(share(300, -5), null);
    assert.equal(share(NaN, 1000), null);
    assert.match(formatShare(null), /cannot confirm/);
  });
});

describe("concentration", () => {
  it("HHI: monopoly is 10000, four equal shares are 2500", () => {
    assert.equal(hhi([100]), 10000);
    assert.equal(hhi([25, 25, 25, 25]), 2500);
  });
  it("HHI refuses empty/invalid input", () => {
    assert.equal(hhi([]), null);
    assert.equal(hhi([10, -1]), null);
    assert.equal(hhi([0, 0]), null);
  });
  it("labels follow DOJ-style bands and refuse null", () => {
    assert.equal(concentrationLabel(1000), "unconcentrated");
    assert.equal(concentrationLabel(2000), "moderately concentrated");
    assert.equal(concentrationLabel(9000), "highly concentrated");
    assert.equal(concentrationLabel(null), "cannot confirm");
  });
  it("topShare sums only the top N against the stated total", () => {
    const s = topShare([600, 300, 100], 2, 1000);
    assert.equal(s.part, 900);
    assert.equal(s.percent, 90);
    assert.equal(topShare([1], 0, 10), null);
  });
});

describe("evidence grading and refusal", () => {
  it("grades A only with primary source, amount, and denominator", () => {
    assert.equal(gradeEvidence({ primarySource: true, sourceCount: 1, amountKnown: true, denominatorKnown: true }).grade, "A");
    assert.equal(gradeEvidence({ sourceCount: 1, amountKnown: true }).grade, "B");
    assert.equal(gradeEvidence({ sourceCount: 1 }).grade, "C");
    const u = gradeEvidence({});
    assert.equal(u.grade, "U");
    assert.equal(u.canConfirm, false);
  });
  it("every grade carries the limits, incl. correlation is not corruption", () => {
    for (const g of [gradeEvidence({}), gradeEvidence({ primarySource: true, sourceCount: 2, amountKnown: true, denominatorKnown: true })]) {
      assert.ok(g.limits.some((l) => /Correlation is not corruption/.test(l)));
      assert.equal(g.limits.length, LIMITS.length);
    }
  });
  it("answerShare answers exact matches with source and denominator", () => {
    const a = answerShare(records, "Gamma Energy", 1000);
    assert.equal(a.canConfirm, true);
    assert.match(a.answer, /Gamma Energy: \$600 of \$1,000 \(60\.0%\)/);
    assert.match(a.answer, /OpenSecrets/);
  });
  it("answerShare refuses unknown entities and missing denominators", () => {
    assert.equal(answerShare(records, "Delta Unknown", 1000).canConfirm, false);
    assert.match(answerShare(records, "Delta Unknown", 1000).answer, /Cannot confirm/);
    assert.equal(answerShare(records, "Gamma Energy", 0).canConfirm, false);
  });
});

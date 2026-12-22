// Evaluation of the evidence core against the labeled set in eval/cases.json.
// Pure functions, no I/O: scripts/eval.mjs loads the dataset and prints this.
//
// Honest scope: the dataset is fictional and its labels were hand-written
// from docs/METHODOLOGY.md, so this measures conformance of the code to its
// own specification (a regression guard), NOT accuracy against real filings.
// A perfect score here means "behaves as specified on these cases" — nothing
// more. Real-world matching quality would need labeled real filing records,
// which this repo does not redistribute.

import { exactMatch, gradeEvidence, answerShare } from "./evidence.mjs";

const GRADES = ["A", "B", "C", "U"];

function binaryMetrics(pairs) {
  // pairs: [{ expected: boolean, predicted: boolean }] — positive = "confirm/match"
  let tp = 0, fp = 0, fn = 0, tn = 0;
  for (const { expected, predicted } of pairs) {
    if (expected && predicted) tp++;
    else if (!expected && predicted) fp++;
    else if (expected && !predicted) fn++;
    else tn++;
  }
  const total = pairs.length;
  return {
    total, tp, fp, fn, tn,
    accuracy: total ? (tp + tn) / total : null,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null,
    // Refusal = predicting the negative (no match / cannot confirm).
    refusalRate: total ? (tn + fn) / total : null,
    correctRefusalRate: tn + fp ? tn / (tn + fp) : null,
  };
}

/**
 * Run all labeled cases. Returns metrics plus the list of failures
 * (id, expected, predicted) so a regression names the case it broke.
 */
export function runEval(dataset) {
  const failures = [];

  const matchPairs = [];
  for (const c of dataset.matchCases ?? []) {
    const hit = exactMatch(dataset.recordSets[c.set], c.query);
    const predicted = hit ? hit.name : null;
    if (predicted !== c.expected) failures.push({ id: c.id, task: "match", expected: c.expected, predicted });
    matchPairs.push({ expected: c.expected !== null, predicted: predicted !== null });
  }

  const confusion = Object.fromEntries(GRADES.map((g) => [g, Object.fromEntries(GRADES.map((h) => [h, 0]))]));
  let gradeCorrect = 0;
  for (const c of dataset.gradeCases ?? []) {
    const predicted = gradeEvidence(c.input).grade;
    confusion[c.expected][predicted]++;
    if (predicted === c.expected) gradeCorrect++;
    else failures.push({ id: c.id, task: "grade", expected: c.expected, predicted });
  }
  const gradeTotal = (dataset.gradeCases ?? []).length;
  const perGrade = {};
  for (const g of GRADES) {
    const tp = confusion[g][g];
    const predictedCount = GRADES.reduce((acc, e) => acc + confusion[e][g], 0);
    const expectedCount = GRADES.reduce((acc, p) => acc + confusion[g][p], 0);
    perGrade[g] = {
      support: expectedCount,
      precision: predictedCount ? tp / predictedCount : null,
      recall: expectedCount ? tp / expectedCount : null,
    };
  }
  const macro = (key) => {
    const vals = GRADES.map((g) => perGrade[g][key]).filter((v) => v !== null);
    return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null;
  };

  const answerPairs = [];
  for (const c of dataset.answerCases ?? []) {
    const predicted = answerShare(dataset.recordSets[c.set], c.query, c.total).canConfirm;
    if (predicted !== c.expectedCanConfirm) {
      failures.push({ id: c.id, task: "answer", expected: c.expectedCanConfirm, predicted });
    }
    answerPairs.push({ expected: c.expectedCanConfirm, predicted });
  }

  const totalCases = matchPairs.length + gradeTotal + answerPairs.length;
  return {
    totalCases,
    passed: totalCases - failures.length,
    failures,
    match: binaryMetrics(matchPairs),
    grade: {
      total: gradeTotal,
      accuracy: gradeTotal ? gradeCorrect / gradeTotal : null,
      confusion,
      perGrade,
      macroPrecision: macro("precision"),
      macroRecall: macro("recall"),
      // Refusal in grading = predicting U (cannot confirm).
      refusalRate: gradeTotal
        ? GRADES.reduce((acc, e) => acc + confusion[e]["U"], 0) / gradeTotal
        : null,
    },
    answer: binaryMetrics(answerPairs),
  };
}

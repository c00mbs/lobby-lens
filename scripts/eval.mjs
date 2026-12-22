// Run the labeled evaluation set (eval/cases.json) against the evidence
// core and print measured metrics as Markdown.
// Run: npm run eval        (exit code 1 if any labeled case fails)
//
// The dataset is fictional and labeled from docs/METHODOLOGY.md, so this is
// a conformance/regression measurement of the code against its own spec —
// not accuracy against real filings. See docs/EVAL_RESULTS.md.
import { readFileSync } from "node:fs";
import { runEval } from "../src/eval.mjs";

const dataset = JSON.parse(readFileSync(new URL("../eval/cases.json", import.meta.url), "utf8"));
const r = runEval(dataset);
const pct = (v) => (v === null ? "n/a" : `${(v * 100).toFixed(1)}%`);
const num = (v) => (v === null ? "n/a" : v.toFixed(3));

console.log(`Dataset: eval/cases.json v${dataset.version} — fictional records, labels hand-written from docs/METHODOLOGY.md.`);
console.log(`Cases: ${r.totalCases} total (${r.match.total} match, ${r.grade.total} grade, ${r.answer.total} answer); passed ${r.passed}/${r.totalCases}.`);
console.log("");
console.log("| Task | Accuracy | Precision | Recall | Refusal rate | Correct-refusal rate |");
console.log("|---|---|---|---|---|---|");
console.log(`| Exact matching (positive = match) | ${pct(r.match.accuracy)} | ${num(r.match.precision)} | ${num(r.match.recall)} | ${pct(r.match.refusalRate)} | ${pct(r.match.correctRefusalRate)} |`);
console.log(`| Evidence grading A/B/C/U (macro) | ${pct(r.grade.accuracy)} | ${num(r.grade.macroPrecision)} | ${num(r.grade.macroRecall)} | ${pct(r.grade.refusalRate)} (predicted U) | — |`);
console.log(`| Share answers (positive = can confirm) | ${pct(r.answer.accuracy)} | ${num(r.answer.precision)} | ${num(r.answer.recall)} | ${pct(r.answer.refusalRate)} | ${pct(r.answer.correctRefusalRate)} |`);
console.log("");
console.log(`Matching confusion: TP ${r.match.tp} · FP ${r.match.fp} · FN ${r.match.fn} · TN ${r.match.tn}.`);
console.log(`Answer confusion: TP ${r.answer.tp} · FP ${r.answer.fp} · FN ${r.answer.fn} · TN ${r.answer.tn}.`);
console.log("");
console.log("Grading confusion matrix (rows = expected, columns = predicted):");
console.log("");
console.log("| Expected \\ Predicted | A | B | C | U | Support | Precision | Recall |");
console.log("|---|---|---|---|---|---|---|---|");
for (const g of ["A", "B", "C", "U"]) {
  const row = r.grade.confusion[g];
  console.log(`| ${g} | ${row.A} | ${row.B} | ${row.C} | ${row.U} | ${r.grade.perGrade[g].support} | ${num(r.grade.perGrade[g].precision)} | ${num(r.grade.perGrade[g].recall)} |`);
}
if (r.failures.length > 0) {
  console.log("");
  console.log("Failures:");
  for (const f of r.failures) console.log(`- ${f.id} (${f.task}): expected ${JSON.stringify(f.expected)}, predicted ${JSON.stringify(f.predicted)}`);
  process.exitCode = 1;
}

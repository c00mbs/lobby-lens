# Evaluation results — evidence core

## Method

`npm run eval` runs the labeled set in [`eval/cases.json`](../eval/cases.json)
against the pure evidence core in `src/evidence.mjs` (via `src/eval.mjs`)
and prints measured precision, recall, refusal rates, and confusion
matrices. It exits non-zero if any labeled case fails, so CI treats a
conformance regression as a build failure.

Three tasks are evaluated:

1. **Exact matching** — 28 queries over fictional record sets: exact names,
   case/punctuation/corporate-suffix normalization, and refusal cases
   (substring, near-miss typo, expanded name, unknown entity, empty query,
   word order, ambiguous duplicates). Positive = a match is returned.
2. **Evidence grading** — 12 combinations of primary-source / source-count /
   amount-known / denominator-known inputs, labeled A, B, C, or U.
   Refusal = predicting U ("cannot confirm").
3. **Share answers** — 12 `answerShare` calls: exact matches with a
   denominator, plus unknown/substring/ambiguous queries and zero, missing,
   or negative denominators. Positive = `canConfirm: true`.

## Limits — read before quoting any number

- **All records are fictional.** Names and amounts were invented for this
  evaluation; they are not filing data and say nothing about real spenders.
- **Labels come from the specification, not from real-world ground truth.**
  Expected outcomes were hand-written from `docs/METHODOLOGY.md` before
  running the evaluator. A perfect score therefore means "the code behaves
  as specified on these cases" — a regression guard — **not** that matching
  or grading is accurate against real OpenSecrets/FEC records. Measuring
  that would require labeled real filing records, which this repo does not
  redistribute.
- **Refusal-heavy by design.** Roughly half the cases expect refusal,
  because refusing to guess is the behavior most worth protecting. The
  refusal rates below describe this dataset's composition as much as the
  code.
- The public page still reasons in-browser over a static 2024 snapshot;
  this evaluation covers the tested core only, not the page's full UI.

## Measured results

Output of an actual `npm run eval` run (reproduce it yourself; the numbers
below are the script's, not hand-typed):

Dataset: eval/cases.json v1 — fictional records, labels hand-written from docs/METHODOLOGY.md.
Cases: 52 total (28 match, 12 grade, 12 answer); passed 52/52.

| Task | Accuracy | Precision | Recall | Refusal rate | Correct-refusal rate |
|---|---|---|---|---|---|
| Exact matching (positive = match) | 100.0% | 1.000 | 1.000 | 46.4% | 100.0% |
| Evidence grading A/B/C/U (macro) | 100.0% | 1.000 | 1.000 | 25.0% (predicted U) | — |
| Share answers (positive = can confirm) | 100.0% | 1.000 | 1.000 | 66.7% | 100.0% |

Matching confusion: TP 15 · FP 0 · FN 0 · TN 13.
Answer confusion: TP 4 · FP 0 · FN 0 · TN 8.

Grading confusion matrix (rows = expected, columns = predicted):

| Expected \ Predicted | A | B | C | U | Support | Precision | Recall |
|---|---|---|---|---|---|---|---|
| A | 3 | 0 | 0 | 0 | 3 | 1.000 | 1.000 |
| B | 0 | 3 | 0 | 0 | 3 | 1.000 | 1.000 |
| C | 0 | 0 | 3 | 0 | 3 | 1.000 | 1.000 |
| U | 0 | 0 | 0 | 3 | 3 | 1.000 | 1.000 |

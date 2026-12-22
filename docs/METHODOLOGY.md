# Methodology — what Lobby Lens is, and is not

## What it is
A single self-contained page (`index.html`, GitHub Pages, no build step) that
reasons **in the browser** over a **static snapshot of 2024 filings** loaded
on the page. The analyst rules are implemented as a tested pure core in
[`src/evidence.mjs`](../src/evidence.mjs):

1. **Exact match first** — normalized-name equality only; substring/fuzzy
   matches and ambiguous duplicates refuse instead of guessing
   (`exactMatch`, `buildIndex`/`exactMatchIndexed`).
2. **Arithmetic with denominators** — every share prints numerator,
   denominator, and percent (`share`, `formatShare`, `topShare`).
3. **Concentration measured** — Herfindahl–Hirschman Index with standard
   bands (`hhi`, `concentrationLabel`).
4. **Evidence graded with limits** — A/B/C/U grades (`gradeEvidence`);
   every answer carries the same limits: correlation is not corruption,
   no mind-reading, no legal conclusions, data has edges.
5. **Refusal over invention** — unknown entity or missing denominator
   returns "cannot confirm from the loaded filings" (`answerShare`).

## What it is not
- **Not a live LLM and not live filings.** No model is called and no filing
  is fetched at answer time in this public build. A separate full-stack
  analyst exists privately; this repo does not claim it.
- **Not a corruption detector.** Money + issue + timing in public filings
  do not prove a vote, contract, bribe, or bargain.
- **Not complete.** Undisclosed ("dark") money cannot be named; filings
  lag and get amended. The disclosed map is real and incomplete by design.

## Verify it yourself
```bash
npm test          # core + analysis/eval/config + page-invariant tests, zero dependencies
npm run bench
npm run eval      # 52 labeled cases (fictional records) — see EVAL_RESULTS.md for limits
npm run analysis  # reproducible pipeline over a fictional sample — see ANALYSIS_RESULTS.md
```
Configuration for the analysis thresholds lives in `config.example.json`
(copy to `config.json`); see `CONFIGURATION.md`. There are no API keys or
secrets to configure — nothing here calls a model or fetches live filings.
Always verify a consequential claim against the primary filing.

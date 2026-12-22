# Trade ranges — estimates, never exact amounts

STOCK Act Periodic Transaction Reports disclose trades over $1,000 within
45 days **in dollar ranges**, not exact amounts. Therefore:

- Every trade figure prints its disclosed range (`src/trade-range.mjs`).
- Aggregates carry low/high bounds; a midpoint is always labeled
  "estimate, not the amount."
- "~$724M estimated 2024 volume" is a tracker compilation of ranges;
  trackers differ by method and the page says so.
- A disclosed trade proves asset, timing, and range. It does not prove
  inside information was used. Flag checkers justify scrutiny, not verdicts.

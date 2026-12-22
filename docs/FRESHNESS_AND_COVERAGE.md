# Freshness strategy & coverage limits

## Freshness
- The public page is a **dated snapshot** (2024 filings, built Dec 21, 2026),
  labeled as such everywhere a figure appears. It is never "live."
- Every statistic has a source record (`data/source-registry.json`):
  publisher, title, URL, cycle, retrieval date, calculation with inputs.
- `freshness()` in `src/source-record.mjs` flags a record **stale** once its
  age passes the source's filing cadence (lobbying: annual/quarterly LDA
  filings; FEC: cycle; NJ ELEC: annual). Stale figures stay citable as
  history and must be labeled history — never presented as current.
- Refresh procedure: re-pull each registry URL, update `retrievedAt`,
  recompute from recorded inputs, diff against the snapshot, publish a
  dated changelog entry, re-run tests + evals thrice before deploy.
- Amendments: filings get amended. A figure is "as filed/retrieved on
  [date]"; corrections follow `CORRECTIONS_AND_LEGAL.md`.

## Coverage — what is NOT loaded (printed on the page, not buried)
- Not every member of Congress: NJ delegation files (14) with donor
  snapshots only where sourced; members without one show committee and
  jurisdiction only, honestly empty rather than estimated.
- Not a complete vote record, not live filings, not undisclosed money —
  dark money is a floor ($1B+), never a named total.
- Lobbying figures are LDA-reported spending; grassroots and other
  influence spending outside the LDA definition are excluded, so totals
  understate total influence spending.
- Trade data are disclosed ranges (see `TRADE_RANGES.md`).
- Trenton coverage is NJ ELEC-reported lobbying, not all state influence.

# $0 pipeline guards

How Lobby Lens moves beyond the 2024 static snapshot to live automated
pipelines (FEC, Senate LDA, NJ ELEC state filings) without data-maintenance
costs — and the traps guarded against so it stays truly $0 and low-touch.

## The four guards (implemented in `src/pipeline-guards.mjs`, tested)

1. **Public Actions + cache diffs.** The repo stays public: standard
   GitHub-hosted runner minutes are free for public repos, while private
   repos cap out and a retrying scraper parsing bulk zips can burn quota.
   Raw downloads are cached (`actions/cache`) and hashed (SHA-256);
   `planParse()` re-parses only sources whose content changed. A 20-minute
   job timeout is the hard stop against a hung scraper.
2. **Stale source ≠ broken parser.** `classifyFreshness()` returns
   `fresh`, `stale-source` (owner: source — nothing new published within
   cadence, parser healthy), `parser-broken` (owner: us), `schema-shifted`
   (owner: us — layout changed), or `never-parsed`. Federal FEC/LDA feeds
   are structured and predictable; state portals including NJ ELEC are the
   brittle link (layout changes, bulk-export quirks, scanned PDFs), so the
   flag must never blame the source for our parser, or vice versa.
3. **Row-count + date sanity before any swap.** `validateSnapshot()`
   refuses empty snapshots, row-count collapse (>50% loss — partial or
   rate-limited response), row-count spikes (>5x — duplicate merge),
   future-dated records, coverage moving backwards, missing required
   fields, and schema-hash mismatch.
4. **Last good snapshot stays live.** `decideSnapshotSwap()` is the single
   gate: on any failure it keeps the last good snapshot, writes nothing,
   and the refresh job exits non-zero — fails loudly, never silently
   overwrites. The commit step in the workflow only runs after a pass.

## Refresh flow

Scheduled weekly (`.github/workflows/data-refresh.yml`) → restore raw cache
→ download → hash → parse diffs only → per-source freshness classification →
sanity gate → commit accepted snapshot + cache manifest, or fail loudly with
the last good snapshot untouched. Concurrency group prevents racing swaps.

## Honest limits

- Free public-runner minutes are generous, not infinite: weekly cadence,
  diff-only parsing, and the timeout keep usage trivial.
- NJ ELEC parsing will break someday; the guard's job is to say so plainly
  (`parser-broken` / `schema-shifted`) and keep serving last-good data
  until the parser is fixed.
- No snapshot is ever swapped on a partial response. Stale-and-honest beats
  fresh-and-wrong.

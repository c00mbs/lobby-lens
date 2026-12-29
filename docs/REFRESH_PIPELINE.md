# Lobby Lens refresh pipeline

Money moves power. This pipeline proves where it moved — and says plainly
where it has not looked yet.

## What is automated, and what is not

Exactly one source is automated:

| Source | Mode | How it updates |
| --- | --- | --- |
| LDA.gov filings (U.S. Senate Office of Public Records) | **Automated** | `scripts/refresh.mjs` fetches one complete quarter from the official REST API, validates it, and swaps the snapshot only if every check passes. |
| Federal Election Commission | Manual | A human reads the FEC statistical summary, verifies the figure, and re-dates the registry record. |
| OpenSecrets | Manual | A human verifies totals/tables against OpenSecrets pages. No scraping. |
| NJ ELEC | Manual | A human reads the ELEC release/report for Trenton figures. |
| House Clerk (Periodic Transaction Reports) | Manual | A human reads range-disclosed PTR PDFs. Ranges stay ranges. |
| Capitol Trades via Motley Fool | Manual | A human verifies the tracker compilation; it stays labeled a range-based estimate. |

Every refresh run prints the manual sources labeled `[MANUAL]` with status
`manual-review-required`. A green refresh therefore never means "everything
is current" — it means the LDA snapshot is current as of its `retrievedAt`,
and the manual records are exactly as old as their registry dates say.

`data/source-registry.json` carries the same split per record
(`automation`, `refreshMode`, `periodCovered`, `retrievedAt`,
`lastVerifiedAt`, `status`, `nextPeriodToVerify`). Registry revision
`2026-12-28.1` aligned the registry to 2026 honestly: the LDA record targets
2026's latest complete quarter (third quarter at revision time; fourth
quarter was still in progress and is never published as a complete period),
its `retrievedAt` stays `null` until a snapshot actually lands, and the
2024-era manual figures keep their 2024 labels with the next period a human
must verify named explicitly. No figure was carried forward under a newer
label, and no 2025/2026 manual figure was invented to fill the gap.

## The automated path, step by step

1. **Target scope.** Default is the latest *complete* quarter
   (`latestCompletePeriod`): on 2026-12-28 that is 2026 third quarter; 2026
   fourth quarter becomes the target on 2027-01-01. `--year`/`--period`
   override for rehearsals and backfills. A quarter still in progress is
   structurally partial and is never the default.
2. **Fetch.** `GET https://lda.gov/api/v1/filings/` with `filing_year`,
   `filing_period`, `page`, `page_size`, `ordering=-dt_posted`, following
   pagination until the API's `next` link is null. Document and `next`
   URLs must be on `lda.gov`; anything else is refused as a schema shift.
3. **Parse.** Each filing normalizes to a row: `id` (filing UUID), `date`
   (from `dt_posted`), `amount` + `amountKind` (`income` for lobbying
   firms, `expenses` for self-filers), registrant/client names and IDs,
   filing year/period/type, and the filing document URL. A filing with no
   reported amount keeps `amount: null` — never `$0`, because "no amount
   reported" and "$0 reported" are different facts. A filing reporting
   *both* income and expenses stops the run: the schema changed or our
   understanding did, and guessing is not an option.
4. **Build candidate.** Rows are deduplicated by UUID (identical duplicates
   dropped and counted; conflicting duplicates refuse the run), sorted
   deterministically, and stamped with `retrievedAt`, a content `revision`
   (`sha256:…` of the rows), a `schemaFingerprint` of the raw filing shape,
   completeness (`fetchedCount` vs the API's `count`), and totals.
5. **Validate, fail-closed.** See the gate list below.
6. **Swap or refuse.** On success, the candidate is written atomically
   (temp file + rename) to `data/lda-candidate-snapshot.json`,
   `data/lda-last-good-snapshot.json`, and finally
   `data/published-dataset.json` LAST as the atomic commit point the
   public page reads. On any failure, **nothing is written**,
   the job exits 1, and the previous last good snapshot stays live,
   byte-for-byte untouched.

### Amount semantics — read before quoting a total

Snapshot totals are sums of amounts **as filed** in the fetched quarter,
with amendments included as separate filings. They are **not** a
deduplicated lobbying total and must not be presented as one. Downstream
aggregation decides how amendments, terminations, and no-activity reports
count, using each row's `filingType`. This is the same honesty rule as the
registry's "dark money is a floor, not a total": the pipeline records what
was filed and labels what the sum is.

## The validation gate

A candidate is refused (last good stays live, exit 1) if any of these hold:

- Pagination incomplete: `fetchedCount < expectedCount`, a `next` link was
  still outstanding at `--max-pages`, or the API `count` changed
  mid-pagination (a moving target is not a snapshot).
- Zero rows.
- Scope mismatch: any row outside the requested year/quarter, or the
  candidate scope differs from the requested scope.
- Row count collapsed below 50% of the TYPED LDA baseline or spiked above
  5× it. Typed means `snapshotType: "lda-filings"` from the LDA source
  with LDA-shaped rows (`classifyBaseline`). The legacy
  `data/last-good-snapshot.json` holds 7 source-registry records, is NOT
  an LDA baseline, and is never compared against or overwritten; a
  non-LDA/absent baseline is a first LDA ingestion judged on completeness
  and internal consistency, loudly labeled.
- Newest record date in the future, coverage moved backwards versus last
  good, or `newestDate` inconsistent with the rows.
- `retrievedAt` invalid or in the future.
- Duplicate row IDs, missing date/registrant/client, negative or
  non-finite amounts, amounts without a valid `amountKind`.
- `revision` does not match row content (snapshot altered after build).
- Schema fingerprint differs from last good (LDA filing shape shifted) —
  see "Schema changes" below for the human sign-off path.
- The candidate carries a credential field (`apiKey`, `authorization`,
  `token`). Secrets never enter a snapshot.
- The existing last good file is corrupt JSON: the job refuses to overwrite
  the only baseline it cannot read. A *missing* last good is a first run
  and is allowed, loudly noted, judged without a baseline.

Warnings (missing filing document URLs) are printed but do not block.

## Rate limits and why a key matters

LDA.gov publishes two throttles: **15 requests/minute anonymous** and
**120/minute with a registered API key**. The producer paces itself just
under each ceiling (4.1s between anonymous requests, 0.6s with a key) and
treats HTTP 429 as a hard stop — no retry hammering of a public API.

A full quarter is roughly 27,500 filings (2026 third quarter's API count
was in that range when this was written; it varies by quarter). The math:

- **Anonymous:** 25 rows/page → ~1,100 pages at 15/min → over 70 minutes.
  That does not fit the 20-minute CI timeout, and the run will fail closed
  rather than publish a partial quarter. Anonymous mode is for smoke tests
  (`--max-pages`, `--dry-run`), not full refreshes.
- **Registered key:** the producer requests 100 rows/page and paces at
  0.6s. If LDA.gov honors 100/page, a quarter is ~275 pages, a few minutes.
  If it caps pages lower, completeness checks still catch any shortfall,
  and even at 25/page the keyed pace finishes inside the CI timeout.

Register a free key at LDA.gov and provide it as the `LDA_API_KEY`
environment variable (a GitHub Actions secret in CI). The key is sent only
to `lda.gov` as an `Authorization: Token …` header, is never logged (runs
print only "registered key present/absent"), and never written to disk.

## Modes

```sh
# Live refresh of the latest complete quarter (CI default)
LDA_API_KEY=… node scripts/refresh.mjs

# Rehearse: fetch, parse, validate, report — write nothing
node scripts/refresh.mjs --dry-run

# Smoke test pagination without a key (expected: refused as incomplete)
node scripts/refresh.mjs --dry-run --max-pages 2

# Offline: parse a local fixture, no network. Fixture format is one LDA
# page envelope or { "pages": [ …envelopes ] }. Fixtures are synthetic
# test data and must be labeled as such wherever they are stored.
node scripts/refresh.mjs --offline-fixture path/to/fixture.json --dry-run

# Explicit scope (backfill/rehearsal)
node scripts/refresh.mjs --year 2026 --period third_quarter --dry-run

# Alternate output paths (tests, rehearsals)
node scripts/refresh.mjs --candidate-out /tmp/candidate.json --last-good /tmp/last-good.json
```

Unknown flags are errors, not ignored: a typo'd flag in CI must fail
loudly instead of silently running a different refresh. `--help` lists
every flag. Exit 0 means the snapshot was accepted (or, with `--dry-run`,
that validation passed); exit 1 means refused/failed with nothing written.

## CI integration notes

The existing weekly workflow (Mondays 07:00 UTC, 20-minute timeout,
commit `data/` only when the refresh step exits 0) matches this producer's
contract as-is: `node scripts/refresh.mjs` with no arguments. Two
integration cleanups for whoever lands this in the repo:

- Add `LDA_API_KEY` as a repository secret and pass it to the refresh
  step's environment; without it, full-quarter runs will fail closed on
  time/throttle, by design.
- The workflow's raw-download cache step and its comment about a cache
  manifest describe the earlier gate-only design. This producer does not
  read a cache manifest; remove or update that step/comment so the
  workflow does not claim a mechanism that is not running.

## Schema changes

The snapshot stores a `schemaFingerprint` (hash of the raw filing's field
names). If LDA.gov changes the filing shape, the fingerprint mismatch
blocks the swap. A human then reviews the new shape against
`src/refresh-producer.mjs`, updates the parser and tests if needed, and
re-runs once with `--accept-schema-change` as explicit sign-off. The flag
is a deliberate human act, never a CI default.

## Manual-source update procedure

1. Open the publisher source named in the registry record.
2. Verify the new period's figure and its exact period/as-of labeling.
3. Update the record: figure, `periodCovered`, `cycle`, `retrievedAt`,
   `lastVerifiedAt`, calculation inputs, and `nextPeriodToVerify`; bump
   `registryRevision` and `revisedAt`.
4. Never relabel an old figure with a new period, never estimate a missing
   figure, and keep floors labeled as floors and ranges labeled as ranges.

## Tests

```sh
node --test test/refresh-producer.test.mjs
```

The suite covers period targeting, amount parsing (including null
preservation), schema-refusal cases, completeness/deduplication, every
validation-gate refusal, last-good preservation, manual-source labeling,
offline-fixture parsing, strict argument parsing, and revision
determinism — all with synthetic fixtures, no network.


## Foundation fix (v1.2.1, Dec 28, 2026)

- Typed LDA baseline separate from source registry (above); first-run
  validation no longer compares filings against registry records.
- Validated output connects to the public app: refresh publishes
  `data/published-dataset.json` (datasetVersion, retrievedAt, scope,
  rowCount, revision, totals-as-filed semantics, top clients as filed)
  written last via temp-file + rename. `index.html` fetches only that
  manifest (textContent rendering, honest fallback) and displays dataset
  version/retrieval/status in Pilot scope. Embedded editorial figures keep
  their frozen dataset label until reconciled — never silently relabeled.
- Shipped manifest status is `manual-frozen-awaiting-first-lda-refresh`:
  no automated refresh has published yet. Production dry-run smoke
  Dec 28, 2026: LDA.gov 2026 Q3 count 27,526 filings; 2-page anonymous
  fetch parsed real filings and was correctly REFUSED as incomplete,
  nothing written. A full publish needs `LDA_API_KEY` (anonymous pacing
  cannot finish a quarter inside CI timeout) and a non-dry-run dispatch.
- Workflow `.github/workflows/data-refresh.yml` describes this producer
  (typed paths, manifest-last, manual sources labeled); scheduled runs
  dry-run by default.

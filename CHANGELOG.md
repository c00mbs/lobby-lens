## v1.2.1 — Foundation (Dec 28, 2026)

- Typed LDA baseline (`lda-filings`) separate from legacy source-registry snapshot; first-ingestion validation fixes 7-row false-spike trap.
- Atomic publish: candidate + LDA last-good + `data/published-dataset.json` manifest last; public page reads manifest, displays dataset version/retrieval/status, honest frozen fallback.
- Workflow aligned with producer; production LDA dry-run smoke verified (2026 Q3 count 27,526; partial fetch refused, nothing written).

# Changelog

All notable changes to Lobby Lens are recorded here. Dataset versions are
named alongside the release that shipped them, and empty or not-yet-due
periods are called out rather than passed over.

## v1.2 — 2026-12-28

Dataset: `LL-2026Q3-20261228.1` (manual snapshot)

### Data

- Federal lobbying (LDA) coverage is **2026 Q1–Q3** (January–September 2026),
  totaling **~$4.1B**. The top 20 account for **$365.67M** combined,
  including Realtors at **$57.44M** and the Chamber at **$53.18M**.
- **2026 Q4 is empty** in this dataset and stays empty until filings are due
  on **January 20, 2027**. No estimate or projection is shown in its place.
- FEC coverage runs **through November 23, 2026**. The following period is
  empty until **January 31, 2027**.
- NJ ELEC **2025** is live at **$110.56M**. The 2024 comparison uses the
  **revised** figure of **$104.93M**; the originally reported **$103.01M**
  remains visible so the revision is auditable, and 2024 is labeled as a
  **baseline** wherever it appears.
- The dataset is a **manual snapshot**, and is labeled as one. FEC,
  OpenSecrets, and NJ ELEC refreshes are manual and labeled as manual.

### Added

- **Evidence Trail** entries with `LL-EV` identifiers, linking each claim to
  the source records behind it.
- **Relationship graph** with three explicit edge states: **documented**,
  **inferred**, and **not established**.
- **Contradiction** view: where records disagree, both values are shown with
  their status instead of one silently replacing the other.
- **Coverage** statements on every view, naming the period and sources
  covered — and not covered.
- **Compare** view that keeps every figure attached to its own period,
  source, and label, including the 2024 baseline label.
- **Watchlist** for saving names to follow. Saved names only — **no live
  alerts**.

### Changed

- Evidence is expressed as qualitative **evidence states**. Lobby Lens does
  not attach percentage confidence scores to claims.
- Refresh pipeline status is stated plainly: the LDA producer is a
  **candidate** that must pass validation before its output can publish, and
  validation is **fail-closed** — a failed or incomplete validation publishes
  nothing and leaves the previous dataset live.

### Pilot scope

- v1.2 is a pilot release. In scope: the coverage above, Evidence Trail,
  graph, contradiction, coverage, compare, and the saved-names watchlist.
  Out of scope: live alerts, not-yet-due filing periods, percentage
  confidence scores, and any claim that a payment caused a policy outcome.

---

# Changelog

## Unreleased — 2026-12-22 audit hardening
- Fixed analyst entity bugs: unsupported politicians no longer default to
  another member's file; named NJ members no longer shadowed by the
  top-spender answer. Ambiguous organizations ask for clarification;
  post-2024 and instruction-injection questions refuse explicitly.
- Fixed global-search self-XSS (query echo now escaped); added CSP meta
  and referrer policy; historical-snapshot chip in the header.
- `test/audit-critical.test.mjs`: external audit critical cases run
  against the real shipped analyst code. See docs/AUDIT_VERIFICATION.md.

## 0.3.0 — 2026-12-22
- Evidence Chains (Money → Access → Policy → Action → Assessment) with
  automatic downgrade of unsourced links and causal-language rejection.
- Rules-based analyst labels and refusal rules; model answers must pass
  a citation verifier or are rejected.
- Optional on-device AI behind explicit opt-in: no key, no account,
  no spend, nothing leaves the device.
- Guarded $0 data pipeline: content-hash cache diffs, stale-vs-broken
  flags, row-count/date sanity, last-good snapshot gate.

## 0.2.0 — 2026-12-22
- Tested evidence core (exact match, share arithmetic, HHI, A/B/C/U
  grading, refusal paths), labeled 52-case evaluation, reproducible
  analysis pipeline over a fictional sample, methodology and
  data-source documentation, CI.

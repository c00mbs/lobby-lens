# Changelog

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

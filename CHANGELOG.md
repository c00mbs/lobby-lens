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

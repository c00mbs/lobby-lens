# Independent audit verification — Dec 22, 2026

Claim-by-claim check of an external source-and-deployment review ("Elle")
against the live repository (head `310699c` at audit time) and the live
GitHub Pages site. Verdicts: confirmed / partly / not reproduced. Fixes
landed with this document; regression tests in `test/audit-critical.test.mjs`
run the real shipped analyst code extracted from `index.html`.

## Deployment
- Public repo + source accessible: **confirmed**.
- Live site blocked (HTTP 403 sandbox policy): **not reproduced** — the
  deployed page loads and renders (verified by fetch and headless Chrome,
  desktop 1440px and mobile 390px, three runs each). The 403 was the
  reviewer's sandbox, as the review itself noted.
- `index.html` ~1.79 MB / 1,489 lines: **confirmed in substance** —
  1,883,834 bytes / 1,572 lines at audit head. Gzip transfer ~1.34 MB.
  The weight is mostly embedded images (hero WebP ~0.80 MB; repeated
  logo/OG data-URIs). Splitting data/logic/presentation remains a
  maintainability recommendation, not a correctness defect; the analyst
  core is already mirrored in tested `src/` modules. Not refactored in
  this pass — a blind split of a working single file risks more than it
  fixes before a pilot.

## Data integrity
- 2024 snapshot: **confirmed and now labeled harder** — header chip reads
  "Historical · 2024 snapshot"; analyst scope line and footer already
  named cycle, build date (Dec 21, 2026), and exclusions.
- Top-20 arithmetic reproduces from the loaded table: 20 rows sum to
  $531.2M; $531.2M / $4,400M = 12.1% (test-enforced).
- Source records (`data/source-registry.json`) carry id, publisher, URL,
  cycle, retrieval date, cadence, and calculation formula/inputs
  (test-enforced). Amended filings and missing-vs-zero remain refresh
  concerns handled by the pipeline guards (`docs/PIPELINE_GUARDS.md`):
  partial/rate-limited snapshots refuse to swap; last-good stays live.
- Record-level verification of every figure against primary filings was
  **not** re-performed in this pass; figures are as sourced in the
  registry/footer. That remains the top pre-promotion task.

## Analyst critical cases (all now test-enforced)
| Case | Before | After |
|---|---|---|
| Unsupported politician | **Bug**: defaulted to Andy Kim's file | Cannot-confirm + coverage stated |
| Named NJ politician ("Who is Jeff Van Drew funded by?") | **Bug**: answered Realtors (who-branch shadowed) | Correct member file |
| Donations prove bribery? | Correct refusal | Unchanged, tested |
| Post-2024 / current / last year | 2025–26 only | Any year ≥2025, today/latest/current/last/next year |
| Percentage question | Correct with denominator | Tested: $24.4M ÷ $4,400M = 0.55% |
| Ambiguous org ("insurance", "hospital") | Silently picked one spender | Clarification requested |
| Malicious instructions | Fell through to fallback | Explicit restrictions-stay refusal |

## Security
- **XSS found and fixed**: global search echoed the raw query into
  `innerHTML` (self-XSS via `<img onerror>`). Now escaped via
  `escapeHtml`; regression-tested. Analyst answers never echo raw input.
- **CSP added** (meta): `default-src 'self'`, `object-src 'none'`,
  `base-uri 'self'`, scripts limited to self/inline + the opt-in
  Transformers.js CDN, fonts from Google Fonts, model downloads from
  Hugging Face hosts only on explicit opt-in. Inline script/style still
  require `'unsafe-inline'` — stated honestly; removing it needs the
  file split above. No `'unsafe-eval'` (only `'wasm-unsafe-eval'` for
  the on-device model).
- No external `<script src>`, no trackers/analytics, no localStorage.
  Searches do not leave the browser; the only fetch is the same-origin
  source registry after opt-in. Google Fonts is the one third-party
  request on load (no SRI possible on its dynamic CSS).
- One `http://` source link upgraded to `https://`.

## UX / deployment readiness
- Three channels (lobbying / campaigns / outside-dark) are separate
  tabs with separate receipts; citations sit beside claims; snapshot
  limits print before questions (scope line) and on every answer.
- Mobile: viewport, bottom nav, 27 media queries, 81 aria attributes;
  headless 390px render clean. Desktop 1440px clean. Keyboard: `/`
  focuses search, Escape closes, focus-visible outlines present.
- Still open (honest): live/refresh data beyond 2024, record-level
  figure re-verification, single-file split, LICENSE decision,
  journalist pilot validation, on-device model first-click test.

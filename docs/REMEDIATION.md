# Lobby Lens — GitHub Pages remediation (December 28, 2026)

Fresh build authored from the remediation spec only. Nothing was read, run, or
copied from any earlier Lobby Lens build. Nothing has been pushed, posted, or
paid for; deployment is a separate, explicit decision.

## Deliverables

| File | What it is |
| --- | --- |
| `index.html` | Single-file page: markup, CSS, and JS inline. Layered blues + platinum + true gold-foil gradient, cursive Stephanie signature in the footer. No external assets, fonts, or trackers. |
| `test/remediation.test.mjs` | Node test suite. It extracts the exact `<script id="app-logic">` block shipped in `index.html` and runs it in a `vm` context with no DOM, so the tested code is the shipped code. |
| `docs/REMEDIATION.md` | This document. |

Run the tests with:

```sh
node --test test/remediation.test.mjs
```

## What was fixed / built

### Current-period data, empty periods left empty
- 2026 Q1–Q3 headline: ~$4.1B federal lobbying January–September 2026
  (OpenSecrets, published November 12, 2026); top 20 spenders $365.67M;
  National Association of Realtors $57.44M; U.S. Chamber of Commerce $53.18M.
- Top-20 share shown as ~8.9% and explicitly labeled **approximate because
  the denominator is rounded** ($365.67M ÷ ~$4,100M). Per-day figures divide
  by 273 days (Jan 1–Sep 30) and say so.
- Q4 2026 is an explicit empty state until the January 20, 2027 filing
  deadline. FEC data is loaded through November 23, 2026; year-end is empty
  until January 31, 2027. Nothing is estimated into those gaps.
- NJ delegation: Mullock (NJ-2), Bennett (NJ-7), Hamawy (NJ-12) as
  members-elect seating January 3, 2027, committees unassigned, newcomer
  donor files empty; Booker reelected; Mejia (NJ-11) oath April 20, 2026,
  committees Homeland Security and Small Business.
- 2024 figures are labeled a **historical baseline** (top 20: $531.2M), with
  an explicit note that a full year is not directly comparable to Q1–Q3 2026.

### Evidence discipline
- No numeric score is attached to any claim anywhere on the page. The five
  evidence states are used verbatim: *Directly documented*, *Calculated from
  documented figures*, *Partially supported*, *Unverified*, *Not established*.
- Percentages derived from a roster are only ever shown with numerator and
  denominator (e.g. committee assignments listed for 1/5 = 20% of the named
  NJ set). `rosterPercent()` cannot produce a bare percentage.
- Every calculated figure shows its denominator in the same sentence.

### Grader semantics
- Five toggles. All five marked yields exactly:
  **"All five evidence requirements marked present"** — followed in the UI by
  a pointer to the disclaimer.
- The grader never characterizes the result as a documented or verified
  connection (those phrases do not appear in the page at all; a test asserts
  their absence). A disclaimer checklist states that the boxes record the
  reader's marks, that money plus a later vote does not by itself establish
  causation, and that underlying records — not the checklist — are what to cite.

### Analyst (honestly labeled rules-based)
- Deterministic intent/entity resolution over the loaded records; labeled
  "Rules-based investigative analyst," not dressed up as general AI.
- Multi-topic questions: every detected topic is addressed in one answer.
- Pronouns: reused only when the prior subject is a single entity. After a
  two-entity question, a pronoun triggers a clarification request instead of
  a guess. Naming a new entity resets the subject, so a later pronoun binds
  to the new subject, never the old one.
- Comparisons are kind-aware: politician vs. spender is explicitly
  distinguished as not like-for-like (with a note that no loaded record links
  a spender's total to a named officeholder); spender vs. spender computes
  the difference with denominators; politician vs. politician shows seats and
  committees and refuses to invent donor amounts.
- Unsupported questions (stock trades, contracts, vote prediction, bribery
  findings, causal-influence claims, personal finances, unloaded periods)
  return an explicit unsupported answer plus the loaded scope — never a
  generic fallback paragraph, and never a record dump about a named person
  as a substitute answer. Partly supported questions answer the supported
  part and flag the rest.
- Answer structure is fixed: *You asked / Understood as / (Clarification) /
  (Unsupported + loaded scope) / Records matched / Established / Calculated
  (denominators shown) / Unverified or not established / Sources*.
- All user input is HTML-escaped before rendering (question echo, watchlist
  names, source labels).

### Dark money and Trenton
- 2024 outside spending $4.46B; shell/dark portion **>$1.3B as a lower
  bound**, with the lower-bound share (>$1,300M ÷ $4,460M, more than ~29.1%)
  labeled as a bound, not a total.
- Terminology kept apart: *undisclosed ultimate source* vs.
  *immediate-source disclosure*, with an explicit warning against both
  over- and under-statement.
- NJ ELEC: 2024 revised $104.93M vs. original $103.01M (superseded, kept
  visible for reconciliation; revision = $1.92M); 2025 $110.56M.

### Clipboard, watchlist, accessibility
- Clipboard: success is claimed only when `navigator.clipboard.writeText`
  resolves. On rejection or a missing Clipboard API, the page says plainly
  that nothing was copied, gives the reason, and opens a manual-copy
  textarea with the text selected. `copyText()` returns `{ok:false, reason}`
  and is unit-tested for resolve / reject / missing-API paths.
- Watchlist: persisted in `localStorage` on the device only, restores on
  load, dedupes, supports per-item remove and full clear, degrades honestly
  if storage is refused, and carries a privacy note (no account, no sync,
  visible to anyone with the browser profile).
- Accessibility: labeled inputs, visible `:focus-visible` outlines,
  `aria-live="polite"` regions for the grader verdict, analyst answers,
  clipboard status, and watchlist status; table captions and scoped headers.

### Sources, privacy, alerts
- Source register table: source, period covered, publication / retrieval /
  revision, URL — opensecrets.org, lda.gov, fec.gov, elec.nj.gov,
  clerk.house.gov. Version frozen December 28, 2026; newer filings do not
  silently rewrite the page.
- Privacy: local-only. The analyst runs in the browser; the watchlist is the
  only stored data and never leaves the device.
- Alerts are split into three honest lanes: historical records (loaded,
  static), rules (in-browser pattern matching), and live alerts (**not
  delivered** — the page watches no feed and sends no notifications).

## Tests

41 → 43 tests covering: calculation arithmetic (365.67/4100, per-day ÷273,
roster n/d, ELEC revision, dark-money lower bound), grader verdict semantics
and banned phrasing, absence of any hard-coded score percentage, analyst
multi-topic / pronoun / subject-reset / comparison / unsupported logic,
clipboard failure paths, watchlist persistence logic, mandatory content
strings, accessibility hooks, brand constraints, and mobile-overflow CSS
assertions (box-sizing, `overflow-x` guards, fluid grid `minmax(min(100%,…))`,
scrollable table wrappers, 640px breakpoint, viewport meta).

Mobile overflow is asserted at the CSS level because no browser is available
in this build environment; that is a structural check, not a rendered-pixel
check (see gaps).

## Honest gaps

1. **Figures are as specified in the remediation brief, frozen Dec 28, 2026.**
   They were not re-fetched live from OpenSecrets/LDA/FEC/ELEC/Clerk during
   this build; the source register records publication/retrieval/revision
   dates as given. Re-verify against the live sources before any public
   promotion, and again after the January 20 and January 31, 2027 deadlines.
2. **No rendered-browser check.** Layout, gold-foil rendering, cursive
   signature fallback, and true mobile overflow were verified by CSS
   assertions and code inspection only. A quick visual scan on a real phone
   and desktop is still required before this replaces anything live.
3. **Analyst coverage is bounded by design.** It answers only the loaded
   scope listed on the page; entity/topic recognition is keyword-based, so
   unusual phrasings may land in clarification or unsupported rather than a
   matched answer. That failure mode is deliberate (ask, don't guess), but it
   is a real limit.
4. **Booker's committee assignments are not restated** in the loaded set and
   are labeled as such rather than filled from memory.
5. **Not deployed.** No push, post, or spend has occurred. GitHub Pages
   publication, custom domain, and any announcement remain separate explicit
   decisions.

# Lobby Lens

**Money moves power. Lobby Lens proves where it moved.**

Lobby Lens traces who pays to influence public policy — federal lobbying,
campaign and PAC money, outside spending, and New Jersey state-level money —
and shows the evidence behind every claim it makes. Where the record does not
establish a connection, Lobby Lens says so plainly instead of filling the gap.

- **Release:** v1.2
- **Dataset:** `LL-2026Q3-20261228.1` — a manual snapshot (see
  [Data refresh and provenance](#data-refresh-and-provenance))
- **Release notes:** [CHANGELOG.md](CHANGELOG.md)
- **v1.2 specification:** [docs/V12.md](docs/V12.md)

## What v1.2 covers

The live v1.2 dataset covers **2026 Q1–Q3** federal lobbying (January–September
2026), FEC records through **November 23, 2026**, and New Jersey ELEC figures
for 2025 with a revised 2024 comparison. Periods whose filings are not yet due
are shown **empty**, never estimated or backfilled.

| Coverage | Period | Figure | Status |
| --- | --- | --- | --- |
| Federal lobbying (LDA) | 2026 Q1–Q3 (Jan–Sep 2026) | ~$4.1B total | Live |
| Federal lobbying, top 20 | 2026 Q1–Q3 | $365.67M combined | Live |
| Realtors | 2026 Q1–Q3 | $57.44M | Live |
| Chamber | 2026 Q1–Q3 | $53.18M | Live |
| Federal lobbying | 2026 Q4 | — | Empty until Jan 20, 2027 |
| FEC | Through Nov 23, 2026 | — | Live through that date; next period empty until Jan 31, 2027 |
| NJ ELEC | 2025 | $110.56M | Live |
| NJ ELEC | 2024, revised | $104.93M | Revised figure |
| NJ ELEC | 2024, as originally reported | $103.01M | Superseded by the revision above |

Where 2024 figures appear anywhere in Lobby Lens, they are labeled as a
**2024 baseline** — a comparison point, not current-period data. The revised
2024 NJ ELEC figure ($104.93M) is the one used for comparison; the originally
reported $103.01M is retained only so the revision itself stays visible and
auditable.

Empty means empty. Q4 2026 lobbying and the FEC period after November 23, 2026
contain no records in this dataset because those filings are not yet due
(January 20, 2027 and January 31, 2027 respectively). Lobby Lens does not
project, annualize, or estimate them.

## How to read the evidence

Every claim in Lobby Lens carries an **evidence state**. Evidence states are
qualitative labels grounded in the underlying records. Lobby Lens does not
attach percentage confidence scores to claims, because a made-up number would
imply a precision the records do not support.

### Evidence Trail (`LL-EV`)

Each claim links to an Evidence Trail entry identified by an `LL-EV` ID. The
trail shows the source records behind the claim so a reader can check the
claim against the filings themselves rather than taking Lobby Lens's word
for it.

### Relationship graph

Connections between organizations, people, committees, and filings are drawn
as a graph, and every edge is classified one of three ways:

- **Documented** — a source record directly establishes the connection.
- **Inferred** — the connection is suggested by the records but not directly
  established by any single one of them; the inference is labeled as such.
- **Not established** — the available records do not establish the connection.
  Lobby Lens shows this state explicitly rather than omitting the question or
  implying an answer.

A documented payment is evidence that money moved. It is not, by itself, proof
that the payment influenced any vote, decision, or outcome, and Lobby Lens
does not present it as such.

### Contradiction, coverage, and compare

- **Contradiction** — where records disagree (for example, an originally
  reported figure and a later revision), both values are shown with their
  status instead of silently overwriting one with the other.
- **Coverage** — every view states what period and sources it covers, and
  what it does not cover, so an empty result reads as "no records in
  coverage," not "nothing happened."
- **Compare** — side-by-side comparison keeps each figure attached to its
  own period, source, and label (including the 2024 baseline label), so
  unlike figures are never blended into a single number.

### Watchlist

The watchlist saves names a reader wants to follow. It is a saved-names list
only: **there are no live alerts.** Adding a name does not trigger monitoring,
notifications, or automatic updates when new filings arrive.

## Data refresh and provenance

Dataset `LL-2026Q3-20261228.1` is a **manual snapshot**, assembled and checked
by hand. It is not the output of a fully automated pipeline, and Lobby Lens
labels it that way wherever the dataset version is shown.

The refresh pipeline is deliberately honest about its own maturity:

- **LDA (federal lobbying):** an automated producer is a *candidate* only. It
  must pass validation before any output it generates can replace the manual
  snapshot, and validation is **fail-closed** — if validation fails or cannot
  complete, nothing is published and the previous dataset stays live.
- **FEC, OpenSecrets, and NJ ELEC:** refreshes are **manual**, and data from
  these sources is labeled as manually refreshed wherever it appears.

No source is presented as automated until it actually is.

## Pilot scope

v1.2 is scoped as a pilot:

- **In scope:** the coverage in the table above; Evidence Trail (`LL-EV`)
  entries; the documented / inferred / not-established graph; contradiction,
  coverage, and compare views; and the saved-names watchlist.
- **Out of scope:** live alerts of any kind; Q4 2026 and post–November 23,
  2026 FEC records before their filings are due; percentage confidence
  scores; and any claim that a payment caused a policy outcome.

## What Lobby Lens does not do

- It does not estimate, project, or fill in periods whose filings are not
  yet due.
- It does not convert evidence into percentage confidence scores.
- It does not treat an inferred connection as a documented one, or an
  undocumented one as established.
- It does not send live alerts from the watchlist.
- It does not claim a manual refresh was automated.

## Limits beside the claims

- **Correlation is not corruption.** Money, issue, and timing in public filings do not, by themselves, prove any single vote, contract, bribe, or bargain.
- **No legal conclusions.** Lobby Lens shows records, calculations, and evidence states; it does not determine that any person or organization broke the law.
- Sources include OpenSecrets and the Federal Election Commission (FEC), labeled with period and retrieval context wherever figures appear.

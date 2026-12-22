# Tier split — free baseline, partner-sponsored refresh

The funding frame: the baseline is free and self-healing forever; partners
sponsor speed, depth, and coverage — never access to the baseline itself.

## Baseline (free, forever, $0 to run)

- Federal (FEC + Senate LDA) and New Jersey (NJ ELEC) public snapshot.
- Weekly automated refresh on public GitHub Actions, diff-only parsing,
  sanity-gated swaps, last-good fallback (see `PIPELINE_GUARDS.md`).
- Evidence Chains, source registry, stale-vs-broken flags, corrections log.
- Anyone can read it, cite it, and check the receipts. No paywall on proof.

## Partner-sponsored (newsrooms, coalitions, foundations)

Sponsors fund the marginal cost of going further, in the open:

- **Faster cadence** — daily or filing-deadline refreshes instead of weekly.
- **Custom bill-to-donor tracking** — a newsroom's or coalition's bills,
  committees, and races wired into Evidence Chains for their coverage area.
- **New states in the registry** — each added state portal (parser +
  schema guard + freshness cadence) sponsored once, then maintained by the
  same self-healing pipeline.
- **Pilot validation** — journalist-in-the-loop checks of chain language,
  corrections process, and citation fidelity before wider rollout.

## Who funds which

- Civic-tech & democracy foundations (Knight Foundation, Omidyar Network,
  Arnold Ventures, Craig Newmark Philanthropies): grants or program-related
  investments for the nonpartisan accountability baseline and state expansion.
  Eligibility may require a nonprofit, fiscal sponsor, newsroom, or
  university partner — Lobby Lens does not claim nonprofit status.
- Journalism accelerators & NJ media funds (Matter, Tiny News Collective
  ecosystems, local philanthropy): pilot cadence and newsroom validation.
- Gov-relations / B2B compliance (only if a paid tier is ever chosen):
  PR teams, unions, and advocacy firms tracking opposition spending and ad
  decoders — a separate commercial lane that never gates the public baseline.

## The funder's first question, answered

"How do you move beyond the 2024 static snapshot without high
data-maintenance costs?" Scheduled free pipelines on a public repo,
content-hash cache so only diffs re-parse, stale flags that distinguish
source silence from parser breakage, and a sanity gate that keeps the last
good snapshot live on any failure. Maintenance is exception-driven — a loud
failure naming its owner — not a standing data team.

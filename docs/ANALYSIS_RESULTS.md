# Analysis results — reproducible pipeline over sample data

## Method

`npm run analysis` runs `src/analysis.mjs` over
[`data/sample-spenders.json`](../data/sample-spenders.json) and prints a
deterministic Markdown report: share distribution (mean/median/p90, Gini),
concentration (HHI overall and within industry, top-N shares with
denominators), and anomaly flags (amount z-score and period-over-period
change, thresholds from `config.example.json` — see
`docs/CONFIGURATION.md`). Invalid records are excluded and counted, never
silently repaired. Same dataset + same config ⇒ byte-identical output, so
this document can be re-derived exactly.

The point of the pipeline is that the *method* is reproducible and tested
(`test/analysis-eval-config.test.mjs`) before it is ever pointed at real
extracts. The public page applies the same concentration/share arithmetic
to its loaded 2024 OpenSecrets + FEC snapshot in the browser.

## Limits — read before quoting any number

- **Every record is fictional.** Names, industries, and amounts were
  invented to exercise the pipeline. Nothing below describes real lobbying,
  real companies, or real filings, and none of it may be quoted as such.
- **Descriptive, not causal.** Concentration, shares, and anomaly flags
  describe a distribution. They do not prove influence, wrongdoing, or that
  any payment caused any decision — correlation is not corruption.
- **Small-n HHI floor.** With only 4 records per fictional industry, the
  lowest possible within-industry HHI is 2500 (four equal shares), so every
  industry lands in the "highly concentrated" band by construction. That is
  an artifact of the sample size, not a finding — and exactly the kind of
  denominator a reader should be shown.
- Anomaly flags are tripwires for a human to inspect, not findings. On real
  data a flag would mean "look at the primary filing", nothing more.

## Measured output

Output of an actual `npm run analysis` run with default config (reproduce
it yourself; the numbers below are the script's, not hand-typed):

Dataset: data/sample-spenders.json v1 — 24 fictional sample records (0 excluded as invalid). Config: built-in defaults (= config.example.json).

| Measure | Value |
|---|---|
| Total (fictional $) | $6,200,000 |
| Mean / median / p90 | $258,333 / $225,000 / $450,000 |
| Min / max | $90,000 / $600,000 |
| Std. dev. (population) | $136,349 |
| Gini coefficient | 0.292 |
| HHI (0–10000) | 532.7 — unconcentrated (bands: <1500 unconcentrated, >2500 highly) |
| Top-5 share | $2,370,000 of $6,200,000 (38.2%) |
| Top-10 share | $3,935,000 of $6,200,000 (63.5%) |

By fictional industry:

| Industry | Records | Total | Share of all | Within-industry HHI | Concentration |
|---|---|---|---|---|---|
| Energy | 4 | $1,350,000 | $1,350,000 of $6,200,000 (21.8%) | 3244.4 | highly concentrated |
| Tech | 4 | $1,230,000 | $1,230,000 of $6,200,000 (19.8%) | 3144.3 | highly concentrated |
| Finance | 4 | $1,015,000 | $1,015,000 of $6,200,000 (16.4%) | 2782.2 | highly concentrated |
| Health | 4 | $940,000 | $940,000 of $6,200,000 (15.2%) | 3361.2 | highly concentrated |
| Transport | 4 | $835,000 | $835,000 of $6,200,000 (13.5%) | 2921.9 | highly concentrated |
| Food | 4 | $830,000 | $830,000 of $6,200,000 (13.4%) | 2808.8 | highly concentrated |

Anomaly flags (descriptive tripwires, not findings; |z| >= 2 or |period change| >= 50%):

- Gamma Energy (Energy, $600,000): amount z-score 2.51 (|z| >= 2)
- Tau Renewables (Energy, $180,000): period change +100.0% (|change| >= 50%)
- Nu Agriculture (Food, $170,000): period change +325.0% (|change| >= 50%)

Ranked sample records (fictional):

| # | Name | Industry | Amount | Share of sample total |
|---|---|---|---|---|
| 1 | Gamma Energy | Energy | $600,000 | $600,000 of $6,200,000 (9.7%) |
| 2 | Eta Telecom | Tech | $500,000 | $500,000 of $6,200,000 (8.1%) |
| 3 | Delta Pharma | Health | $450,000 | $450,000 of $6,200,000 (7.3%) |
| 4 | Sigma Petroleum | Energy | $420,000 | $420,000 of $6,200,000 (6.8%) |
| 5 | Kappa Cloud | Tech | $400,000 | $400,000 of $6,200,000 (6.5%) |
| 6 | Psi Capital | Finance | $380,000 | $380,000 of $6,200,000 (6.1%) |
| 7 | Iota Motors | Transport | $350,000 | $350,000 of $6,200,000 (5.6%) |
| 8 | Acme Widgets | Food | $300,000 | $300,000 of $6,200,000 (4.8%) |
| 9 | Omega Insurance | Finance | $275,000 | $275,000 of $6,200,000 (4.4%) |
| 10 | Phi Biologics | Health | $260,000 | $260,000 of $6,200,000 (4.2%) |
| 11 | Theta Foods | Food | $250,000 | $250,000 of $6,200,000 (4.0%) |
| 12 | Gamma Software | Tech | $240,000 | $240,000 of $6,200,000 (3.9%) |
| 13 | Alpha Securities | Finance | $210,000 | $210,000 of $6,200,000 (3.4%) |
| 14 | Epsilon Airlines | Transport | $200,000 | $200,000 of $6,200,000 (3.2%) |
| 15 | Tau Renewables | Energy | $180,000 | $180,000 of $6,200,000 (2.9%) |
| 16 | Nu Agriculture | Food | $170,000 | $170,000 of $6,200,000 (2.7%) |
| 17 | Delta Freight | Transport | $160,000 | $160,000 of $6,200,000 (2.6%) |
| 18 | Upsilon Grid | Energy | $150,000 | $150,000 of $6,200,000 (2.4%) |
| 19 | Zeta Bank | Finance | $150,000 | $150,000 of $6,200,000 (2.4%) |
| 20 | Chi Hospitals | Health | $130,000 | $130,000 of $6,200,000 (2.1%) |
| 21 | Lambda Rail | Transport | $125,000 | $125,000 of $6,200,000 (2.0%) |
| 22 | Mu Beverages | Food | $110,000 | $110,000 of $6,200,000 (1.8%) |
| 23 | Beta Health | Health | $100,000 | $100,000 of $6,200,000 (1.6%) |
| 24 | Beta Circuits | Tech | $90,000 | $90,000 of $6,200,000 (1.5%) |

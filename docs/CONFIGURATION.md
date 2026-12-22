# Configuration

Lobby Lens has no secrets to configure. The public build calls no model and
fetches no live filings, so there are no API keys, tokens, or credentials
anywhere in this repo — and none should be added to a config file here.

What *is* configurable is the offline analysis tooling
(`scripts/analysis.mjs`). Copy the example and edit:

```bash
cp config.example.json config.json   # config.json is git-ignored
npm run analysis                      # picks up ./config.json automatically
npm run analysis -- --config path/to/other.json
```

With no `config.json`, the built-in defaults in `src/config.mjs` apply; they
are identical to `config.example.json` (a test enforces this, so the example
can never silently drift from the code).

## Parameters

| Key | Default | Meaning |
|---|---|---|
| `snapshot.year` | `2024` | Describes the static snapshot loaded on the public page. Changing it does **not** fetch newer filings — the page's data is fixed until a new snapshot is published. |
| `snapshot.sources` | `["OpenSecrets", "Federal Election Commission"]` | Source names printed with answers. See `docs/DATA_SOURCES.md`. |
| `analysis.topN` | `[5, 10]` | Which top-N shares the analysis reports (e.g. top-5 share of the total, denominator always shown). |
| `analysis.anomalyZThreshold` | `2.0` | Flag a record whose amount is at least this many population standard deviations from the mean. A tripwire for human inspection, not a finding. |
| `analysis.yoyChangeThresholdPct` | `50` | Flag a record whose amount changed by at least this percent versus its `previousAmount`. |
| `hhiBands.unconcentratedBelow` | `1500` | HHI below this is labeled "unconcentrated" in analysis output. |
| `hhiBands.highlyConcentratedAbove` | `2500` | HHI above this is labeled "highly concentrated"; between the two cutoffs is "moderately concentrated". |

The HHI defaults follow the standard DOJ/FTC bands and match the fixed
cutoffs `concentrationLabel()` uses in `src/evidence.mjs`. The config bands
affect only the offline analysis labels, not the evidence core or the page.

## Validation

`resolveConfig()` in `src/config.mjs` merges your file over the defaults and
validates every field (positive thresholds, ordered HHI bands, non-empty
source list, …). An invalid config stops the analysis with named errors
instead of silently changing results. Unknown keys are ignored, so the
`_comment` field in the example is safe to keep or delete.

## Environment

- Node.js ≥ 20 (`engines` in `package.json`); zero npm dependencies.
- No environment variables are read by the page, the core, or the scripts.

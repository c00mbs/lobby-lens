<div align="center">

# 🔵 LOBBY LENS

## Who Pays Politicians?

**Follow the check. Then read the law.**

[![Live site](https://img.shields.io/badge/▶_OPEN_THE_LIVE_SITE-0B3D91?style=for-the-badge)](https://c00mbs.github.io/lobby-lens/)
[![GitHub Pages](https://img.shields.io/badge/GitHub_Pages-main_%2F_root-1565C0?style=for-the-badge&logo=github&logoColor=white)](https://c00mbs.github.io/lobby-lens/)
[![Public data](https://img.shields.io/badge/2024_filings-OpenSecrets_%2B_FEC-42A5F5?style=for-the-badge)](#sources)

### 🌐 **Live:** [c00mbs.github.io/lobby-lens](https://c00mbs.github.io/lobby-lens/)

</div>

---

> **Politicians are not paid one way. They are surrounded three ways** — lobbyists paid to talk to them, campaign money paid to elect them, and outside money paid to surround a race. Lobby Lens separates the three checks, shows the receipts, and prints what the evidence does *not* prove beside what it does.

## ✨ Features

| | What you can do |
|---|---|
| 🔎 **Search the money map** | Search a politician, company, or issue — or ask the rules-based investigative analyst directly. |
| 🏛️ **Politicians** | New Jersey delegation files with donors and committees: who funds whom. |
| 💵 **Money** | The top 20 lobbying spenders, industry totals, and each spender's influence read. |
| 📈 **Trades** | Disclosed congressional stock trades, traced against the public record. |
| 🔔 **Alerts** | A watchlist with tripwires for when the money moves. |
| 🧭 **The three checks** | **Pay to talk** (lobbying) · **Pay to elect** (campaigns & PACs) · **Pay to surround** (outside & dark money) — same Capitol, different receipt. |
| 📡 **Signals** | Concentration, clusters, spikes, blind spots, and the revolving door, computed from the filings. |
| 🎯 **Your Washington exposure** | A heuristic score for how much of your business sits inside a rule someone else is paying to shape. |
| 🏙️ **Federal + Trenton** | From $4.4B in 2024 federal lobbying to New Jersey's state-capital money. |

## 🔎 The rules-based investigative analyst — deliberate by design

> **Ask where the money is going. Get the receipts — and the limit.**

This analyst is deliberately narrow. It answers **only from the 2024 filing data loaded on the page**. If those filings cannot confirm something, it says so instead of guessing.

1. **Match exactly** — a named spender, politician, or issue first; no fuzzy leap to a conclusion.
2. **Show the arithmetic** — every share, ratio, and per-day figure displays its denominator.
3. **Cite the filing** — source and cycle on every answer.
4. **State the limit** — what it does not prove is printed beside what it does.

And the hard lines it never crosses:

- **Correlation is not corruption.** Money, issue, and timing in public filings do not, by themselves, prove any single vote, contract, bribe, or bargain.
- **No mind-reading.** It does not claim to know a donor's or a politician's private motives.
- **No legal conclusions.** Nothing here is legal advice or a finding that anyone broke the law.
- **Data has edges.** Filings arrive on reporting schedules, get amended, and sometimes lag; $1B+ in dark money cannot be named at all. The disclosed map is real — and incomplete by design.
- **Uncertainty stays visible.** Where the record is thin or missing, the answer says that plainly instead of filling the gap with confidence.

## 📚 Sources

Built on public records, principally the **2024 filings** from:

- **[OpenSecrets](https://www.opensecrets.org/)** — lobbying and campaign-finance data compiled from official disclosures.
- **[Federal Election Commission (FEC)](https://www.fec.gov/)** — the official source for federal campaign-finance filings.

Always verify a consequential claim against the primary filing before relying on it.

## 🛠️ How it works

The app is a single, self-contained page — [`index.html`](index.html) —
published with **GitHub Pages** from the `main` branch (root folder).
No build step: open the live link and it runs.

The analyst's rules are also implemented as a tested, dependency-free core:

```text
c00mbs/lobby-lens
├── index.html            ← the entire Lobby Lens app (static 2024 snapshot)
├── src/evidence.mjs      ← exact match · share arithmetic · HHI · evidence grades · refusal
├── src/analysis.mjs      ← share distribution · Gini · concentration · anomaly flags
├── src/eval.mjs          ← precision/recall/refusal/confusion over the labeled set
├── src/config.mjs        ← validated analysis parameters (no secrets — nothing to authenticate)
├── src/evidence-chain.mjs ← Money→Access→Policy→Action→Assessment, downgrade rules
├── src/analyst.mjs       ← analyst labels, refusal rules, model-answer citation verifier
├── src/ai-router.mjs     ← opt-in on-device model routing ($0, off by default)
├── src/browser-ai.mjs    ← in-browser embedding ranking behind explicit opt-in
├── src/source-record.mjs ← source records with retrieval dates
├── src/trade-range.mjs   ← disclosed trade-range parsing, garbage refused
├── src/pipeline-guards.mjs ← cache diffs, stale-vs-broken, last-good snapshot gate
├── eval/cases.json       ← 52 labeled cases over fictional records (see limits below)
├── eval/evidence-chain-cases.json ← 14 chain conformance cases (fictional)
├── data/sample-spenders.json ← fictional sample for the reproducible analysis pipeline
├── data/source-registry.json ← source records; freshness/cache manifests beside it
├── config.example.json   ← copy to config.json to tune thresholds (docs/CONFIGURATION.md)
├── test/                 ← 51 tests: core, chains, analyst, pipeline guards, page invariants
├── scripts/              ← bench · eval · eval-chains · analysis · refresh
└── docs/                 ← METHODOLOGY · DATA_SOURCES · EVIDENCE_CHAINS · PIPELINE_GUARDS · …
```

```bash
npm test          # zero dependencies
npm run bench
npm run eval      # labeled conformance evaluation; fails on any regression
npm run analysis  # reproducible descriptive analysis over the fictional sample
npm run eval:chains # Evidence Chain conformance cases (fictional; regression guard)
```

### Measured results — and what they do not mean

- **Evaluation** ([docs/EVAL_RESULTS.md](docs/EVAL_RESULTS.md)): all 52
  labeled cases pass — matching precision/recall 1.000 with a 46.4% refusal
  rate, grading accuracy 100% across A/B/C/U, share-answer precision/recall
  1.000. The records are **fictional** and the labels were hand-written from
  [docs/METHODOLOGY.md](docs/METHODOLOGY.md), so this measures conformance
  of the code to its own specification — a regression guard — **not**
  accuracy against real filings.
- **Analysis pipeline** ([docs/ANALYSIS_RESULTS.md](docs/ANALYSIS_RESULTS.md)):
  deterministic concentration/share/anomaly report over 24 fictional sample
  records (HHI 532.7, Gini 0.292, top-10 share 63.5% of the sample total).
  Sample figures describe invented data only; the method is what transfers
  to the loaded snapshot, and the doc names its artifacts (e.g. the small-n
  HHI floor) beside the numbers.

Honest scope: the default analyst is rules-based and reasons in-browser over
the loaded 2024 OpenSecrets + FEC snapshot. It is not a live LLM and does not
fetch live filings; when the snapshot cannot confirm something, it says so.

## ⛓️ Evidence Chains

Money → Access → Policy → Action → Assessment. A link is "documented" only
with a summary **and** a source-record id, otherwise it downgrades
automatically. Causal language is rejected in code; `provesInfluence` is
always false. A complete chain justifies scrutiny — never a conclusion.
See [docs/EVIDENCE_CHAINS.md](docs/EVIDENCE_CHAINS.md),
[docs/FRESHNESS_AND_COVERAGE.md](docs/FRESHNESS_AND_COVERAGE.md),
[docs/CORRECTIONS_AND_LEGAL.md](docs/CORRECTIONS_AND_LEGAL.md), and
[docs/TRADE_RANGES.md](docs/TRADE_RANGES.md), and
[docs/AUDIT_VERIFICATION.md](docs/AUDIT_VERIFICATION.md) (independent
audit claims checked thrice, critical analyst/security cases test-enforced). Source records with retrieval
dates and reproducible calculations live in
[data/source-registry.json](data/source-registry.json).

## 🧠 Optional on-device AI — $0, no signup, off by default

Behind an explicit opt-in button (download size disclosed first), the browser
can load an open MiniLM embedding model via Transformers.js and rank source
records by meaning, entirely on-device: no key, no account, no spend, nothing
leaves the device. A larger on-device language model is never downloaded
without its own separate opt-in. Model output, where used, must pass the
citation verifier — uncited numbers and unknown citations are rejected.
Architecture and free-tier fallbacks: [docs/NO_SPEND_AI.md](docs/NO_SPEND_AI.md).
Analyst labeling rules: [docs/ANALYST_HONESTY.md](docs/ANALYST_HONESTY.md).

## 🔁 $0 data pipeline — guarded refresh

This repo stays **public** so GitHub Actions standard runner minutes stay
free. Raw downloads are cached by content hash and only diffs re-parse;
stale flags distinguish "source hasn't updated" from "our parser broke";
row-count/date sanity refuses partial snapshots loudly and the last good
snapshot stays live — never a silent overwrite. Baseline federal + NJ
snapshot stays free and self-healing; partners can sponsor faster cadence
or new states. See [docs/PIPELINE_GUARDS.md](docs/PIPELINE_GUARDS.md) and
[docs/TIER_SPLIT.md](docs/TIER_SPLIT.md).

## 💙 Why it exists

Lobbying is legal. Disclosure is public. And yet the record sits scattered across filings few people have time to read. Lobby Lens exists to make the money legible — boldly, in blue, and without overstating what the evidence shows.

**Follow the money. Read the record. Judge for yourself.**

---

<div align="right">

*Built and signed by*

### 𝒮𝓉𝑒𝓅𝒽𝒶𝓃𝒾𝑒

</div>

## Releases, packages & container

- **Live demo:** [c00mbs.github.io/lobby-lens](https://c00mbs.github.io/lobby-lens/) — static 2024 OpenSecrets + FEC snapshot, no build step, no account.
- **Releases:** [github.com/c00mbs/lobby-lens/releases](https://github.com/c00mbs/lobby-lens/releases) — version history in [`CHANGELOG.md`](CHANGELOG.md) (current `package.json` version 0.3.0). No GitHub Release has been published yet; the tag-driven release workflow ready to land is in [`docs/RELEASING.md`](docs/RELEASING.md).
- **Package:** intentionally `private: true` and zero-dependency (`package-lock.json` pins an empty dependency tree; `npm ci` installs nothing). There is nothing to publish to npm — the page and the tested core are the product.
- **Container:** `docker build -t lobby-lens . && docker run --rm -p 8080:80 lobby-lens`, or `docker compose up`. The image serves only the self-contained `index.html`. The tag-driven GHCR publish workflow ready to land is in [`docs/RELEASING.md`](docs/RELEASING.md).
- **Config:** [`config.example.json`](config.example.json) (schema: [`config.schema.json`](config.schema.json); guide: [`docs/CONFIGURATION.md`](docs/CONFIGURATION.md)). No secrets or API keys exist to configure — the public build calls no model and fetches no live filings. `config.json` and `.env*` are git-ignored.
- **Quantified snapshot:** 51 tests, 52 labeled eval cases (46.4% refusal rate by design), 14 evidence-chain conformance cases, 24 fictional analysis records — method, measured results, and limits in [`docs/EVAL_RESULTS.md`](docs/EVAL_RESULTS.md) and [`docs/ANALYSIS_RESULTS.md`](docs/ANALYSIS_RESULTS.md). Benchmarks: `npm run bench` (this machine's numbers only; fictional fixture, not filing data).

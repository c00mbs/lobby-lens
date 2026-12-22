// Reproducible descriptive analysis over the fictional sample in
// data/sample-spenders.json. Prints Markdown; deterministic for a given
// dataset + config, so docs/ANALYSIS_RESULTS.md can be re-derived exactly.
// Run: npm run analysis [-- --config path/to/config.json]
// Config resolution: --config flag, else ./config.json if present, else the
// built-in defaults (which match config.example.json). See
// docs/CONFIGURATION.md. Sample amounts are fictional — never quote them
// as filing figures.
import { existsSync, readFileSync } from "node:fs";
import { analyzeSpenders } from "../src/analysis.mjs";
import { resolveConfig } from "../src/config.mjs";
import { formatShare } from "../src/evidence.mjs";

const args = process.argv.slice(2);
const configFlag = args.indexOf("--config");
let userConfig = {};
let configSource = "built-in defaults (= config.example.json)";
if (configFlag !== -1 && args[configFlag + 1]) {
  userConfig = JSON.parse(readFileSync(args[configFlag + 1], "utf8"));
  configSource = args[configFlag + 1];
} else if (existsSync(new URL("../config.json", import.meta.url))) {
  userConfig = JSON.parse(readFileSync(new URL("../config.json", import.meta.url), "utf8"));
  configSource = "config.json";
}
const { config, errors } = resolveConfig(userConfig);
if (!config) {
  console.error(`Invalid configuration (${configSource}):`);
  for (const e of errors) console.error(`- ${e}`);
  process.exit(1);
}

const dataset = JSON.parse(readFileSync(new URL("../data/sample-spenders.json", import.meta.url), "utf8"));
const r = analyzeSpenders(dataset.records, config);
if (!r) {
  console.error("No valid records in data/sample-spenders.json — refusing to invent an analysis.");
  process.exit(1);
}

const money = (n) => "$" + Math.round(n).toLocaleString("en-US");
console.log(`Dataset: data/sample-spenders.json v${dataset.version} — ${r.recordCount} fictional sample records (${r.excludedCount} excluded as invalid). Config: ${configSource}.`);
console.log("");
console.log("| Measure | Value |");
console.log("|---|---|");
console.log(`| Total (fictional $) | ${money(r.total)} |`);
console.log(`| Mean / median / p90 | ${money(r.mean)} / ${money(r.median)} / ${money(r.p90)} |`);
console.log(`| Min / max | ${money(r.min)} / ${money(r.max)} |`);
console.log(`| Std. dev. (population) | ${money(r.stdDev)} |`);
console.log(`| Gini coefficient | ${r.gini.toFixed(3)} |`);
console.log(`| HHI (0–10000) | ${r.hhi.toFixed(1)} — ${r.concentration} (bands: <${config.hhiBands.unconcentratedBelow} unconcentrated, >${config.hhiBands.highlyConcentratedAbove} highly) |`);
for (const t of r.topShares) {
  console.log(`| Top-${t.n} share | ${formatShare(t.share)} |`);
}
console.log("");
console.log("By fictional industry:");
console.log("");
console.log("| Industry | Records | Total | Share of all | Within-industry HHI | Concentration |");
console.log("|---|---|---|---|---|---|");
for (const ind of r.industries) {
  console.log(`| ${ind.industry} | ${ind.count} | ${money(ind.total)} | ${formatShare(ind.shareOfAll)} | ${ind.hhi.toFixed(1)} | ${ind.concentration} |`);
}
console.log("");
console.log(`Anomaly flags (descriptive tripwires, not findings; |z| >= ${config.analysis.anomalyZThreshold} or |period change| >= ${config.analysis.yoyChangeThresholdPct}%):`);
console.log("");
if (r.anomalies.length === 0) {
  console.log("- None flagged under the current thresholds.");
} else {
  for (const a of r.anomalies) console.log(`- ${a.name} (${a.industry}, ${money(a.amount)}): ${a.flags.join("; ")}`);
}
console.log("");
console.log("Ranked sample records (fictional):");
console.log("");
console.log("| # | Name | Industry | Amount | Share of sample total |");
console.log("|---|---|---|---|---|");
r.ranked.forEach((row, i) => {
  console.log(`| ${i + 1} | ${row.name} | ${row.industry} | ${money(row.amount)} | ${formatShare(row.shareOfAll)} |`);
});

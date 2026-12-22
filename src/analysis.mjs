// Reproducible descriptive analysis over spender records — pure functions.
// Used by scripts/analysis.mjs on the fictional sample in
// data/sample-spenders.json. The same functions describe the loaded 2024
// snapshot on the page; here they run offline so the pipeline is testable
// and its output can be committed and re-derived byte-for-byte.
//
// Descriptive only: concentration, shares, and anomaly flags describe the
// distribution. They do not prove influence, wrongdoing, or causation —
// see the limits in src/evidence.mjs.

import { hhi, share, topShare } from "./evidence.mjs";
import { DEFAULT_CONFIG } from "./config.mjs";

export function median(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Nearest-rank quantile, q in [0, 1]. */
export function quantile(values, q) {
  if (!Array.isArray(values) || values.length === 0 || !Number.isFinite(q) || q < 0 || q > 1) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.max(1, Math.ceil(q * sorted.length));
  return sorted[rank - 1];
}

/** Gini coefficient of amounts, 0 (equal) .. <1. Null on invalid input. */
export function gini(amounts) {
  if (!Array.isArray(amounts) || amounts.length === 0) return null;
  if (amounts.some((a) => !Number.isFinite(a) || a < 0)) return null;
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  const sorted = [...amounts].sort((a, b) => a - b);
  const weighted = sorted.reduce((acc, a, i) => acc + (i + 1) * a, 0);
  const n = sorted.length;
  return (2 * weighted) / (n * total) - (n + 1) / n;
}

export function labelWithBands(h, bands = DEFAULT_CONFIG.hhiBands) {
  if (h === null || !Number.isFinite(h)) return "cannot confirm";
  if (h < bands.unconcentratedBelow) return "unconcentrated";
  if (h <= bands.highlyConcentratedAbove) return "moderately concentrated";
  return "highly concentrated";
}

/**
 * Analyze records [{ name, industry, amount, previousAmount? }].
 * Invalid records (non-finite/negative amount, missing name) are excluded
 * and counted, never silently repaired. Returns null when nothing valid
 * remains — no invented totals.
 */
export function analyzeSpenders(records, config = DEFAULT_CONFIG) {
  if (!Array.isArray(records)) return null;
  const valid = records.filter(
    (r) => r && typeof r.name === "string" && r.name.trim() && Number.isFinite(r.amount) && r.amount >= 0,
  );
  if (valid.length === 0) return null;

  const amounts = valid.map((r) => r.amount);
  const total = amounts.reduce((a, b) => a + b, 0);
  const mean = total / valid.length;
  const variance = amounts.reduce((acc, a) => acc + (a - mean) ** 2, 0) / valid.length;
  const stdDev = Math.sqrt(variance);
  const overallHhi = hhi(amounts);

  const byIndustry = new Map();
  for (const r of valid) {
    const key = typeof r.industry === "string" && r.industry.trim() ? r.industry : "(unspecified)";
    if (!byIndustry.has(key)) byIndustry.set(key, []);
    byIndustry.get(key).push(r);
  }
  const industries = [...byIndustry.entries()]
    .map(([industry, rows]) => {
      const industryTotal = rows.reduce((a, r) => a + r.amount, 0);
      const industryHhi = hhi(rows.map((r) => r.amount));
      return {
        industry,
        count: rows.length,
        total: industryTotal,
        shareOfAll: share(industryTotal, total),
        hhi: industryHhi,
        concentration: labelWithBands(industryHhi, config.hhiBands),
      };
    })
    .sort((a, b) => b.total - a.total || a.industry.localeCompare(b.industry));

  const topShares = config.analysis.topN.map((n) => ({ n, share: topShare(amounts, n, total) }));

  // Anomaly flags are descriptive tripwires for a human to inspect, not
  // findings. z uses population std-dev; YoY needs a positive prior amount.
  const anomalies = [];
  for (const r of valid) {
    const flags = [];
    const z = stdDev > 0 ? (r.amount - mean) / stdDev : 0;
    if (Math.abs(z) >= config.analysis.anomalyZThreshold) {
      flags.push(`amount z-score ${z.toFixed(2)} (|z| >= ${config.analysis.anomalyZThreshold})`);
    }
    if (Number.isFinite(r.previousAmount) && r.previousAmount > 0) {
      const changePct = ((r.amount - r.previousAmount) / r.previousAmount) * 100;
      if (Math.abs(changePct) >= config.analysis.yoyChangeThresholdPct) {
        flags.push(`period change ${changePct >= 0 ? "+" : ""}${changePct.toFixed(1)}% (|change| >= ${config.analysis.yoyChangeThresholdPct}%)`);
      }
    }
    if (flags.length > 0) anomalies.push({ name: r.name, industry: r.industry ?? null, amount: r.amount, flags });
  }
  anomalies.sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name));

  const ranked = [...valid]
    .sort((a, b) => b.amount - a.amount || a.name.localeCompare(b.name))
    .map((r) => ({ name: r.name, industry: r.industry ?? null, amount: r.amount, shareOfAll: share(r.amount, total) }));

  return {
    recordCount: valid.length,
    excludedCount: records.length - valid.length,
    total,
    mean,
    median: median(amounts),
    p90: quantile(amounts, 0.9),
    min: Math.min(...amounts),
    max: Math.max(...amounts),
    stdDev,
    gini: gini(amounts),
    hhi: overallHhi,
    concentration: labelWithBands(overallHhi, config.hhiBands),
    topShares,
    industries,
    anomalies,
    ranked,
  };
}

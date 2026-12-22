// Configuration for the analysis/eval tooling — pure validation, no I/O.
// The public page does not read this; it reasons in-browser over its loaded
// 2024 snapshot. Defaults here must match config.example.json (a test
// enforces that). No secrets: nothing in this repo calls a model or fetches
// live filings, so there are no API keys to configure.

export const DEFAULT_CONFIG = Object.freeze({
  snapshot: Object.freeze({
    year: 2024,
    sources: Object.freeze(["OpenSecrets", "Federal Election Commission"]),
  }),
  analysis: Object.freeze({
    topN: Object.freeze([5, 10]),
    anomalyZThreshold: 2.0,
    yoyChangeThresholdPct: 50,
  }),
  // DOJ/FTC-style HHI bands; same cutoffs concentrationLabel() uses in
  // src/evidence.mjs. Configurable here for the analysis pipeline only.
  hhiBands: Object.freeze({
    unconcentratedBelow: 1500,
    highlyConcentratedAbove: 2500,
  }),
});

function isPlainObject(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

/**
 * Merge a user config object over the defaults, validating every field.
 * Unknown keys (including "_comment") are ignored. Returns
 * { config, errors } — config is null when errors is non-empty, so a bad
 * config fails loudly instead of silently changing an analysis.
 */
export function resolveConfig(user = {}) {
  const errors = [];
  if (!isPlainObject(user)) return { config: null, errors: ["config must be a JSON object"] };

  const snapshot = isPlainObject(user.snapshot) ? user.snapshot : {};
  const analysis = isPlainObject(user.analysis) ? user.analysis : {};
  const hhiBands = isPlainObject(user.hhiBands) ? user.hhiBands : {};
  for (const [key, value] of [["snapshot", user.snapshot], ["analysis", user.analysis], ["hhiBands", user.hhiBands]]) {
    if (value !== undefined && !isPlainObject(value)) errors.push(`${key} must be an object`);
  }

  const year = snapshot.year ?? DEFAULT_CONFIG.snapshot.year;
  if (!Number.isInteger(year) || year < 1900 || year > 2100) errors.push("snapshot.year must be an integer year");

  const sources = snapshot.sources ?? DEFAULT_CONFIG.snapshot.sources;
  if (!Array.isArray(sources) || sources.length === 0 || sources.some((s) => typeof s !== "string" || !s.trim())) {
    errors.push("snapshot.sources must be a non-empty array of source names");
  }

  const topN = analysis.topN ?? DEFAULT_CONFIG.analysis.topN;
  if (!Array.isArray(topN) || topN.length === 0 || topN.some((n) => !Number.isInteger(n) || n <= 0)) {
    errors.push("analysis.topN must be a non-empty array of positive integers");
  }

  const anomalyZThreshold = analysis.anomalyZThreshold ?? DEFAULT_CONFIG.analysis.anomalyZThreshold;
  if (!Number.isFinite(anomalyZThreshold) || anomalyZThreshold <= 0) {
    errors.push("analysis.anomalyZThreshold must be a positive number");
  }

  const yoyChangeThresholdPct = analysis.yoyChangeThresholdPct ?? DEFAULT_CONFIG.analysis.yoyChangeThresholdPct;
  if (!Number.isFinite(yoyChangeThresholdPct) || yoyChangeThresholdPct <= 0) {
    errors.push("analysis.yoyChangeThresholdPct must be a positive number");
  }

  const unconcentratedBelow = hhiBands.unconcentratedBelow ?? DEFAULT_CONFIG.hhiBands.unconcentratedBelow;
  const highlyConcentratedAbove = hhiBands.highlyConcentratedAbove ?? DEFAULT_CONFIG.hhiBands.highlyConcentratedAbove;
  if (!Number.isFinite(unconcentratedBelow) || unconcentratedBelow <= 0 || unconcentratedBelow > 10000) {
    errors.push("hhiBands.unconcentratedBelow must be in (0, 10000]");
  }
  if (!Number.isFinite(highlyConcentratedAbove) || highlyConcentratedAbove <= 0 || highlyConcentratedAbove > 10000) {
    errors.push("hhiBands.highlyConcentratedAbove must be in (0, 10000]");
  }
  if (Number.isFinite(unconcentratedBelow) && Number.isFinite(highlyConcentratedAbove) && unconcentratedBelow > highlyConcentratedAbove) {
    errors.push("hhiBands.unconcentratedBelow must not exceed hhiBands.highlyConcentratedAbove");
  }

  if (errors.length > 0) return { config: null, errors };
  return {
    config: {
      snapshot: { year, sources: [...sources] },
      analysis: { topN: [...topN], anomalyZThreshold, yoyChangeThresholdPct },
      hhiBands: { unconcentratedBelow, highlyConcentratedAbove },
    },
    errors,
  };
}

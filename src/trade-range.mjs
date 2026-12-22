// Congressional trades are disclosed in dollar RANGES (STOCK Act PTRs),
// never exact amounts. This module keeps that honest: aggregates carry
// low/high bounds, and any midpoint is labeled an estimate, every time.

export function parseRange(text) {
  if (typeof text !== "string") return null;
  const m = text.replace(/[$,]/g, "").match(/([\d.]+)\s*([KM]?)\s*[-–]\s*([\d.]+)\s*([KM]?)/i);
  if (!m) return null;
  const mult = (u) => (u.toUpperCase() === "M" ? 1e6 : u.toUpperCase() === "K" ? 1e3 : 1);
  const low = parseFloat(m[1]) * mult(m[2] || m[4]);
  const high = parseFloat(m[3]) * mult(m[4]);
  if (!Number.isFinite(low) || !Number.isFinite(high) || high < low) return null;
  return { low, high, midpointEstimate: (low + high) / 2, exact: false };
}

export function aggregateRanges(ranges) {
  const valid = (ranges || []).filter((r) => r && Number.isFinite(r.low) && Number.isFinite(r.high));
  if (!valid.length) return null;
  const low = valid.reduce((a, r) => a + r.low, 0);
  const high = valid.reduce((a, r) => a + r.high, 0);
  return {
    count: valid.length,
    low,
    high,
    midpointEstimate: (low + high) / 2,
    label: "Range-based estimate from disclosed brackets — not an exact total. Trackers differ by method.",
  };
}

export function formatRange(r) {
  if (!r) return "cannot confirm — no disclosed range loaded";
  const fmt = (n) => "$" + Math.round(n).toLocaleString("en-US");
  return `${fmt(r.low)}–${fmt(r.high)} (disclosed range; midpoint ${fmt(r.midpointEstimate)} is an estimate, not the amount)`;
}

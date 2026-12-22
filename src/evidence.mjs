// Lobby Lens evidence core — pure functions, no I/O, no network.
//
// This module is the testable core of the analyst rules the README promises:
// exact matching before arithmetic, every share shown with its denominator,
// concentration measured (not vibed), evidence graded with its limits, and a
// plain refusal when the loaded filings cannot confirm an answer.
//
// It deliberately does NOT call a model and does NOT fetch live filings.
// The public page reasons in-browser over a static 2024 snapshot
// (OpenSecrets + FEC). Anything beyond that snapshot is "cannot confirm".

export const LIMITS = Object.freeze([
  "Correlation is not corruption: money, issue, and timing in public filings do not by themselves prove any single vote, contract, bribe, or bargain.",
  "No mind-reading: this does not claim to know a donor's or a politician's private motives.",
  "No legal conclusions: nothing here is legal advice or a finding that anyone broke the law.",
  "Data has edges: filings arrive on reporting schedules, get amended, and sometimes lag; undisclosed money cannot be named at all.",
]);

/** Normalize a name for exact matching: case, punctuation, spacing only. */
export function normalizeName(name) {
  if (typeof name !== "string") return "";
  return name
    .toLowerCase()
    .replace(/[.,'’&]/g, " ")
    .replace(/\b(inc|llc|corp|corporation|company|co|ltd|pac)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Exact-match lookup. Returns the single record whose normalized name equals
 * the query's, or null. Substring/fuzzy matches are NOT returned — a near
 * match is a lead for a human, not an answer.
 */
export function exactMatch(records, query) {
  const q = normalizeName(query);
  if (!q || !Array.isArray(records)) return null;
  const hits = records.filter((r) => normalizeName(r?.name) === q);
  return hits.length === 1 ? hits[0] : null;
}

/**
 * Prebuilt exact-match index: normalize each name once, then O(1) lookup.
 * Ambiguous normalized names map to null — ambiguity refuses, never guesses.
 */
export function buildIndex(records) {
  const index = new Map();
  if (!Array.isArray(records)) return index;
  for (const r of records) {
    const key = normalizeName(r?.name);
    if (!key) continue;
    index.set(key, index.has(key) ? null : r);
  }
  return index;
}

export function exactMatchIndexed(index, query) {
  const q = normalizeName(query);
  if (!q || !(index instanceof Map)) return null;
  return index.get(q) ?? null;
}

/** Share of a total, with the denominator kept attached. Null if unknowable. */
export function share(part, total) {
  if (!Number.isFinite(part) || !Number.isFinite(total)) return null;
  if (total <= 0 || part < 0) return null;
  return { part, total, ratio: part / total, percent: (part / total) * 100 };
}

/** Format a share the way the analyst must print it: numerator AND denominator. */
export function formatShare(s, money = true) {
  if (!s) return "cannot confirm — denominator not in the loaded filings";
  const fmt = (n) =>
    money ? "$" + Math.round(n).toLocaleString("en-US") : String(n);
  return `${fmt(s.part)} of ${fmt(s.total)} (${s.percent.toFixed(1)}%)`;
}

/**
 * Herfindahl–Hirschman concentration over amounts, 0..10000 scale.
 * Returns null for empty/invalid input instead of inventing a number.
 */
export function hhi(amounts) {
  if (!Array.isArray(amounts) || amounts.length === 0) return null;
  if (amounts.some((a) => !Number.isFinite(a) || a < 0)) return null;
  const total = amounts.reduce((a, b) => a + b, 0);
  if (total <= 0) return null;
  return amounts.reduce((acc, a) => acc + ((a / total) * 100) ** 2, 0);
}

export function concentrationLabel(h) {
  if (h === null || !Number.isFinite(h)) return "cannot confirm";
  if (h < 1500) return "unconcentrated";
  if (h <= 2500) return "moderately concentrated";
  return "highly concentrated";
}

/** Top-N share of a total (e.g. top 20 spenders of all lobbying). */
export function topShare(amounts, n, total) {
  if (!Array.isArray(amounts) || !Number.isInteger(n) || n <= 0) return null;
  const top = [...amounts]
    .filter((a) => Number.isFinite(a) && a >= 0)
    .sort((a, b) => b - a)
    .slice(0, n)
    .reduce((a, b) => a + b, 0);
  return share(top, total);
}

/**
 * Grade how well a claim is supported by the loaded record.
 * A: primary filing + amount + denominator. B: sourced amount, no denominator.
 * C: named in a secondary source only. U: cannot confirm from loaded filings.
 * The grade always travels with the limits it does not remove.
 */
export function gradeEvidence({ primarySource = false, sourceCount = 0, amountKnown = false, denominatorKnown = false } = {}) {
  let grade = "U";
  if (primarySource && amountKnown && denominatorKnown) grade = "A";
  else if (sourceCount >= 1 && amountKnown) grade = "B";
  else if (sourceCount >= 1) grade = "C";
  return {
    grade,
    canConfirm: grade !== "U",
    limits: [...LIMITS],
  };
}

/**
 * Answer "what share did X spend?" from loaded records only.
 * Refuses (canConfirm:false) when X is not an exact match or the total is
 * not in the loaded filings — no fuzzy leap, no guessed denominator.
 */
export function answerShare(records, query, total, source = "2024 filings (OpenSecrets + FEC)") {
  const hit = exactMatch(records, query);
  if (!hit || !Number.isFinite(hit.amount)) {
    return {
      canConfirm: false,
      answer: `Cannot confirm from the loaded filings: no exact match for "${query}".`,
      source,
      limits: [...LIMITS],
    };
  }
  const s = share(hit.amount, total);
  if (!s) {
    return {
      canConfirm: false,
      answer: `Cannot confirm the share for ${hit.name}: the denominator is not in the loaded filings.`,
      source,
      limits: [...LIMITS],
    };
  }
  return {
    canConfirm: true,
    answer: `${hit.name}: ${formatShare(s)} — source: ${source}.`,
    share: s,
    source,
    limits: [...LIMITS],
  };
}

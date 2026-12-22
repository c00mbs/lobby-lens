// The analyst, labeled honestly.
//
// TODAY (public build): a rules-based investigative analyst. Deterministic
// exact-match retrieval + arithmetic + evidence grading over the loaded
// snapshot. No model is called. Calling it "AI" without that qualifier
// overclaims, so the label below is the product copy.
//
// TOMORROW (optional, gated): a real model may draft explanations ONLY over
// retrieved records, and every draft must pass validateModelAnswer() —
// citations must be a subset of retrieved source ids, causal/influence
// language is rejected, and the limits block is mandatory. The model
// proposes; the evidence rules dispose. No key, no spend, no claim until
// that path is live and evaluated.

import { containsCausalClaim } from "./evidence-chain.mjs";

export const ANALYST_LABEL = "Rules-based investigative analyst";
export const ANALYST_SUBLABEL =
  "Deterministic retrieval and arithmetic over the loaded 2024 filing snapshot. No live model, no live filings — if the snapshot cannot confirm it, it says so.";

export const MANDATORY_LIMITS = [
  "Correlation is not corruption.",
  "No motive or intent is claimed.",
  "No legal conclusion is drawn.",
  "Undisclosed money cannot be named; the disclosed map is incomplete by design.",
];

const INTENTS = [
  ["prediction", /\b(predict|forecast|will win|next year|going to happen)\b/i],
  ["live", /\b(today|live|latest|current|2025|2026)\b/i],
  ["trades", /\b(stock|trade|trading|options|ticker|ptr)\b/i],
  ["dark-money", /\b(dark money|outside spending|super pac)\b/i],
  ["chain", /\b(evidence chain|follow the (?:check|money)|who paid|access|influence)\b/i],
  ["compare", /\b(vs\.?|versus|compare)\b/i],
  ["funding", /\b(funded by|donors?|contributors?|pac)\b/i],
  ["lobbying", /\b(lobby|lobbying|spent|spending)\b/i],
];

export function classifyQuestion(q) {
  if (typeof q !== "string" || !q.trim()) return "empty";
  for (const [intent, re] of INTENTS) if (re.test(q)) return intent;
  return "lookup";
}

/** Refusals are answers: prediction and live questions refuse on a snapshot. */
export function refusalFor(intent) {
  if (intent === "prediction") return "No prediction. This is a dated filing snapshot, not a forecast model.";
  if (intent === "live") return "Careful: the loaded filings are the 2024 snapshot. A live or current figure cannot be confirmed from them.";
  if (intent === "empty") return "Ask about a spender, a New Jersey politician, an issue, or an evidence chain.";
  return null;
}

/**
 * Gate for any future model-drafted answer. Rejects uncited claims,
 * citations the retrieval never produced, causal language, and answers
 * missing the limits block.
 */
export function validateModelAnswer(answer, retrievedSourceIds = []) {
  const problems = [];
  if (!answer || typeof answer.text !== "string" || !answer.text.trim()) problems.push("empty answer");
  const cited = Array.isArray(answer?.citations) ? answer.citations : [];
  if (!cited.length) problems.push("no citations");
  for (const id of cited) {
    if (!retrievedSourceIds.includes(id)) problems.push(`citation not in retrieved records: ${id}`);
  }
  if (answer?.text && containsCausalClaim(answer.text)) problems.push("causal/influence language");
  const limits = Array.isArray(answer?.limits) ? answer.limits : [];
  for (const required of MANDATORY_LIMITS) {
    if (!limits.includes(required)) problems.push(`missing limit: ${required}`);
  }
  return { ok: problems.length === 0, problems };
}

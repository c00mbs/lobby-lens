// Evidence Chains — Lobby Lens' defining structure.
// Money -> Access -> Policy -> Action -> Assessment.
// A chain documents a financial relationship and its proximity to power.
// It NEVER proves influence, intent, a traded vote, or a bargain.

export const CHAIN_LINKS = ["money", "access", "policy", "action"];
export const LINK_STATUSES = ["documented", "partial", "missing"];

const CAUSAL = /\b(bought|bribed|traded (?:his|her|their|the) vote|in exchange for|because of the (?:donation|contribution|money)|caused (?:him|her|them) to vote|paid (?:him|her|them) to)\b/i;

export function containsCausalClaim(text) {
  return typeof text === "string" && CAUSAL.test(text);
}

function normLink(link) {
  if (!link || typeof link !== "object") return { status: "missing", summary: null, sourceIds: [] };
  const status = LINK_STATUSES.includes(link.status) ? link.status : "missing";
  return {
    status,
    summary: typeof link.summary === "string" && link.summary.trim() ? link.summary.trim() : null,
    sourceIds: Array.isArray(link.sourceIds) ? link.sourceIds.filter((s) => typeof s === "string" && s) : [],
  };
}

/**
 * Build an Evidence Chain. A link counts as documented only with a summary
 * AND at least one source record id; otherwise it is downgraded, never
 * silently trusted.
 */
export function buildChain(input = {}) {
  const links = {};
  for (const name of CHAIN_LINKS) {
    const link = normLink(input[name]);
    if (link.status === "documented" && (!link.summary || link.sourceIds.length === 0)) {
      link.status = link.summary ? "partial" : "missing";
      link.downgraded = "documented requires a summary and a source record";
    }
    links[name] = link;
  }
  const documented = CHAIN_LINKS.filter((n) => links[n].status === "documented");
  const missing = CHAIN_LINKS.filter((n) => links[n].status === "missing");
  const completeness = documented.length / CHAIN_LINKS.length;

  // Assessment language is fixed by completeness — callers cannot upgrade it.
  let assessment;
  if (documented.length === 4) {
    assessment = {
      established: "Money, access, policy, and action are each documented in sourced records.",
      unproven: "Influence, intent, and causation remain unproven. A complete chain justifies scrutiny and questions on the record — not a conclusion that money changed the action.",
      grade: "A",
    };
  } else if (documented.length >= 2) {
    assessment = {
      established: `Documented links: ${documented.join(", ")}.`,
      unproven: `Missing or partial links (${CHAIN_LINKS.filter((n) => links[n].status !== "documented").join(", ")}) mean no influence conclusion can be drawn.`,
      grade: "B",
    };
  } else if (documented.length === 1) {
    assessment = {
      established: `Only the ${documented[0]} link is documented.`,
      unproven: "A single documented link establishes a fact, not a relationship to power.",
      grade: "C",
    };
  } else {
    assessment = {
      established: "Nothing in this chain is documented yet.",
      unproven: "Cannot confirm from the loaded filings.",
      grade: "U",
    };
  }
  return { links, documented, missing, completeness, assessment, provesInfluence: false };
}

export function validateChainText(text) {
  if (containsCausalClaim(text)) {
    return { ok: false, reason: "Causal/influence language is not supported by filings alone. State what is documented and what remains unproven." };
  }
  return { ok: true };
}

/** Compatibility wrapper: {detail, source} links -> graded chain. */
export function buildEvidenceChain(input = {}) {
  const conv = (v) => v && v.source && v.detail
    ? { status: "documented", summary: v.detail, sourceIds: [v.source] }
    : v && v.detail ? { status: "partial", summary: v.detail, sourceIds: [] }
    : { status: "missing", summary: null, sourceIds: [] };
  const chain = buildChain({ money: conv(input.money), access: conv(input.access),
    policy: conv(input.policy), action: conv(input.action) });
  const documented = chain.documented.length;
  return { ...chain, documented, total: 4,
    assessmentText: documented === 4
      ? "Chain complete in filings; influence still not proven."
      : documented === 0
        ? "Cannot confirm: no sourced links in loaded filings."
        : `Partial chain: ${documented}/4 links documented; missing links are cannot-confirm, not inferred.`,
    assessment: documented === 4
      ? "Chain complete in filings; influence still not proven."
      : documented === 0
        ? "Cannot confirm: no sourced links in loaded filings."
        : `Partial chain: ${documented}/4 links documented; missing links are cannot-confirm, not inferred.`,
    limits: ["Correlation is not corruption.", "No motive or legal conclusion."] };
}

/** Citation verifier: uncited numbers and unknown [E#] citations are rejected. */
export function verifyCitations(answer, evidenceIds) {
  const ids = new Set(evidenceIds);
  const cited = [...String(answer).matchAll(/\[E(\d+)\]/g)].map((m) => "E" + m[1]);
  const unknown = cited.filter((c) => !ids.has(c));
  const numbers = String(answer).match(/\$[\d,]+|\b\d+(?:\.\d+)?%/g) || [];
  return { ok: unknown.length === 0 && (numbers.length === 0 || cited.length > 0),
    cited, unknown,
    reason: unknown.length ? "unknown citation" : numbers.length && !cited.length ? "uncited number" : "ok" };
}

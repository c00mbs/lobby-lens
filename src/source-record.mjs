// Source records: every major statistic carries where it came from, when it
// was retrieved, what cycle it describes, and how it was calculated — so a
// reader (or a newsroom) can reproduce it instead of trusting it.

export const REQUIRED_FIELDS = ["id", "publisher", "title", "url", "cycle", "retrievedAt", "calculation"];

export function validateSourceRecord(rec) {
  const problems = [];
  if (!rec || typeof rec !== "object") return { ok: false, problems: ["not an object"] };
  for (const f of REQUIRED_FIELDS) {
    if (rec[f] === undefined || rec[f] === null || rec[f] === "") problems.push(`missing ${f}`);
  }
  if (rec.url && !/^https:\/\//.test(rec.url)) problems.push("url must be https");
  if (rec.retrievedAt && Number.isNaN(Date.parse(rec.retrievedAt))) problems.push("retrievedAt must be an ISO date");
  if (rec.calculation && typeof rec.calculation === "object") {
    if (!rec.calculation.formula) problems.push("calculation.formula missing");
    if (!Array.isArray(rec.calculation.inputs)) problems.push("calculation.inputs must list the input values used");
  }
  return { ok: problems.length === 0, problems };
}

/** Recompute a share calculation from its recorded inputs; null if not reproducible. */
export function reproduceShare(rec) {
  const c = rec?.calculation;
  if (!c || !Array.isArray(c.inputs) || c.inputs.length !== 2) return null;
  const [part, total] = c.inputs;
  if (!Number.isFinite(part) || !Number.isFinite(total) || total <= 0) return null;
  return { part, total, percent: (part / total) * 100 };
}

/**
 * Freshness: a snapshot is stale when its age exceeds the source's filing
 * cadence. Stale is a label, not a deletion — old snapshots stay citable
 * as history, never presented as current.
 */
export function freshness(rec, now = new Date()) {
  const retrieved = rec?.retrievedAt ? Date.parse(rec.retrievedAt) : NaN;
  if (Number.isNaN(retrieved)) return { status: "unknown", label: "Retrieval date not recorded — do not present as current." };
  const ageDays = Math.floor((now.getTime() - retrieved) / 86400000);
  const cadence = Number.isFinite(rec.cadenceDays) ? rec.cadenceDays : 365;
  if (ageDays <= cadence) return { status: "current", ageDays, label: `Retrieved ${ageDays} day(s) ago; within the ${cadence}-day filing cadence.` };
  return { status: "stale", ageDays, label: `Snapshot is ${ageDays} days old, past the ${cadence}-day cadence. Label as history; refresh before presenting as current.` };
}

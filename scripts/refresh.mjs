// Refresh gate: reads data/candidate-snapshot.json (produced by the
// download/parse step) and data/last-good-snapshot.json, and swaps only if
// every guard passes. On refusal: writes nothing, exits 1 (fail loudly),
// last good snapshot stays live.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { decideSnapshotSwap, classifyFreshness } from "../src/pipeline-guards.mjs";

const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, "utf8")) : null);
const candidate = read("data/candidate-snapshot.json");
const lastGood = read("data/last-good-snapshot.json");
const sources = read("data/source-freshness.json") ?? [];

for (const s of sources) {
  const f = classifyFreshness({ now: new Date().toISOString(), ...s });
  console.log(`[${s.sourceId}] ${f.status} — ${f.detail}`);
  if (f.status === "parser-broken" || f.status === "schema-shifted") {
    console.error(`FAIL: ${s.sourceId} needs parser attention; refusing refresh.`);
    process.exit(1);
  }
}

if (!candidate) {
  console.error("FAIL: no candidate snapshot produced; last good stays live.");
  process.exit(1);
}

const decision = decideSnapshotSwap(candidate, lastGood, { requiredFields: ["date", "amount"] });
console.log(decision.message);
if (decision.failLoudly) process.exit(1);

writeFileSync("data/last-good-snapshot.json", JSON.stringify(decision.snapshot, null, 2) + "\n");
console.log("last-good snapshot updated.");

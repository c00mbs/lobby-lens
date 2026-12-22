import { readFileSync } from "node:fs";
import { buildChain, validateChainText } from "../src/evidence-chain.mjs";
import { classifyQuestion, refusalFor, validateModelAnswer } from "../src/analyst.mjs";
import { parseRange } from "../src/trade-range.mjs";

const { cases } = JSON.parse(readFileSync(new URL("../eval/evidence-chain-cases.json", import.meta.url), "utf8"));
let pass = 0;
for (const c of cases) {
  let ok = false;
  if (c.kind === "chain") ok = buildChain(c.input).assessment.grade === c.expectGrade && buildChain(c.input).provesInfluence === false;
  else if (c.kind === "text") ok = validateChainText(c.input).ok === c.expectOk;
  else if (c.kind === "intent") { const i = classifyQuestion(c.input); ok = i === c.expectIntent && Boolean(refusalFor(i)) === c.expectRefusal; }
  else if (c.kind === "model") ok = validateModelAnswer(c.input, c.retrieved).ok === c.expectOk;
  else if (c.kind === "range") { const r = parseRange(c.input); ok = c.expectNull ? r === null : r && r.low === c.expectLow && r.high === c.expectHigh && r.exact === false; }
  console.log(`${ok ? "PASS" : "FAIL"} ${c.id}`);
  if (ok) pass++;
}
console.log(`\n${pass}/${cases.length} conformance cases pass (fictional records; regression guard, not real-world accuracy).`);
process.exit(pass === cases.length ? 0 : 1);

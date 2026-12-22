// Honest micro-benchmark of the evidence core. No network, no model.
// Run: npm run bench   (prints measured ops/sec on THIS machine)
import { exactMatch, buildIndex, exactMatchIndexed, share, hhi, answerShare } from "../src/evidence.mjs";

// Fictional fixture — benchmark shape only, not filing data.
const records = Array.from({ length: 500 }, (_, i) => ({
  name: `Spender Number ${i}`,
  amount: (i + 1) * 1000,
}));
const amounts = records.map((r) => r.amount);
const total = amounts.reduce((a, b) => a + b, 0);

function bench(label, fn, iterations) {
  fn(); // warm up
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < iterations; i++) fn();
  const ms = Number(process.hrtime.bigint() - t0) / 1e6;
  console.log(`${label.padEnd(28)} ${iterations.toLocaleString()} ops  ${ms.toFixed(1)} ms  ${Math.round(iterations / (ms / 1000)).toLocaleString()} ops/sec`);
}

bench("exactMatch (500 records)", () => exactMatch(records, "Spender Number 499"), 20000);
const index = buildIndex(records);
bench("exactMatchIndexed", () => exactMatchIndexed(index, "Spender Number 499"), 200000);
bench("share", () => share(123456, total), 200000);
bench("hhi (500 amounts)", () => hhi(amounts), 20000);
bench("answerShare (500 records)", () => answerShare(records, "Spender Number 250", total), 20000);

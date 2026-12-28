import test from 'node:test'; import assert from 'node:assert'; import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync(new URL('../data/nj-delegation-2026.json',import.meta.url)));
test('2026 receipts sourced no estimates',()=>{assert.equal(d.houseWinners2027.length,12);assert.ok(d.houseWinners2027.every(x=>x.source.startsWith('https://')&&x.receipts>0));assert.match(d.coverage.fecEmpty,/empty|until/);assert.ok(d.empty.length>=3)});

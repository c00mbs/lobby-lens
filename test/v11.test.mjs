// Lobby Lens v1.1 tests.
// Extracts the pure logic script from ../index.html and runs it in a vm
// context with no DOM, so the exact code shipped in the page is tested.
// Run: node --test test/v11.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import vm from "node:vm";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "index.html"), "utf8");

const scriptMatch = html.match(/<script id="app-logic">([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, "app-logic script block must exist in index.html");
const context = vm.createContext({ console });
vm.runInContext(scriptMatch[1], context);
const L = context.LobbyLens;
assert.ok(L, "script must expose globalThis.LobbyLens");

const approx = (actual, expected, eps = 0.01) =>
  assert.ok(Math.abs(actual - expected) <= eps, `expected ~${expected}, got ${actual}`);

/* ---------- preserved remediation guarantees ---------- */

test("preserved: headline figures, Mejia oath, grader marked-present wording", () => {
  for (const s of ["365.67", "57.44", "53.18", "April 20, 2026", "Homeland Security",
                   "marked present", "Rules-based investigative analyst",
                   "Undisclosed ultimate source", "Immediate-source disclosure",
                   "clipboard", "aria-live"]) {
    assert.ok(html.includes(s), `missing preserved string: ${s}`);
  }
  assert.equal(L.graderVerdict(5), "All five evidence requirements marked present");
  assert.equal(L.graderVerdict(0), "0 of 5 evidence requirements marked present.");
});

test("no confidence percentage and no muse URL anywhere in the page", () => {
  assert.doesNotMatch(html, /confidence\s*[:=]?\s*\d+\s*%/i);
  assert.doesNotMatch(html, /\d+\s*%\s*confiden/i);
  assert.doesNotMatch(html, /muse[.]ai/i);
});

test("arithmetic still exact: share, per-day, ELEC, dark-money lower bound", () => {
  assert.equal(L.calculateShare(365.67, 4100).toFixed(1), "8.9");
  approx(L.perDay(365.67, 273), 1.3395, 0.001);
  approx(L.perDay(4100, 273), 15.0183, 0.001);
  approx(104.93 - 103.01, 1.92, 1e-9);
  approx(110.56 - 104.93, 5.63, 1e-9);
  approx(57.44 - 53.18, 4.26, 1e-9);
  assert.equal(L.calculateShare(1300, 4460).toFixed(1), "29.1");
  assert.equal(L.rosterPercent(1, 5).label, "1/5 = 20%");
});

/* ---------- 1) Evidence Trail ---------- */

test("evidence trail: sequential LL-EV ids, all required fields, valid states", () => {
  assert.ok(L.EVIDENCE_TRAIL.length >= 12, "trail should cover the loaded claims");
  L.EVIDENCE_TRAIL.forEach((rec, i) => {
    assert.equal(rec.id, `LL-EV-${String(i + 1).padStart(6, "0")}`);
    for (const f of ["title", "source", "period", "summary", "calculation", "status", "lastReviewed"]) {
      assert.ok(rec[f] && String(rec[f]).trim(), `${rec.id} missing ${f}`);
    }
    assert.ok(L.EVIDENCE_STATES.includes(rec.status), `${rec.id} status ${rec.status}`);
    assert.ok(Array.isArray(rec.supporting) && Array.isArray(rec.contradicting));
  });
  assert.deepEqual([...L.validateEvidenceTrail(L.EVIDENCE_TRAIL)], []);
});

test("evidence trail: supporting/contradicting refs resolve, no self-refs", () => {
  for (const rec of L.EVIDENCE_TRAIL) {
    for (const ref of [...rec.supporting, ...rec.contradicting]) {
      assert.ok(L.evidenceById(ref), `${rec.id} -> unknown ${ref}`);
      assert.notEqual(ref, rec.id);
    }
  }
  assert.equal(L.evidenceById("LL-EV-999999"), null);
  assert.equal(L.evidenceById(""), null);
});

test("evidence trail: key records carry the loaded figures and periods", () => {
  assert.equal(L.evidenceById("LL-EV-000002").amountM, 365.67);
  assert.match(L.evidenceById("LL-EV-000002").calculation, /365\.67M \/ ~\$4,100M = ~8\.9%/);
  assert.match(L.evidenceById("LL-EV-000005").title, /Q4 2026/);
  assert.equal(L.evidenceById("LL-EV-000005").status, "Not established");
  assert.match(L.evidenceById("LL-EV-000009").title, /April 20, 2026/);
  assert.equal(L.evidenceById("LL-EV-000013").amountM, 104.93);
  assert.equal(L.evidenceById("LL-EV-000014").amountM, 103.01);
  assert.ok(L.evidenceById("LL-EV-000013").contradicting.includes("LL-EV-000014"));
  for (const rec of L.EVIDENCE_TRAIL) assert.equal(rec.lastReviewed, "December 28, 2026");
});

test("evidence trail validator fails closed on tampered records", () => {
  const bad = L.EVIDENCE_TRAIL.map((r) => ({ ...r }));
  bad[0] = { ...bad[0], status: "87% sure", supporting: ["LL-EV-424242"] };
  const problems = L.validateEvidenceTrail(bad);
  assert.ok(problems.some((p) => /status/.test(p)));
  assert.ok(problems.some((p) => /unknown record/.test(p)));
});

test("evidence trail UI: clickable ids, detail panel, a11y hooks", () => {
  for (const s of ['id="evidence-trail"', 'id="evidence-list"', 'id="evidence-detail"',
                   "data-evidence", "Open evidence record", "Last reviewed",
                   "Supporting records", "Contradicting records", "Verification status",
                   "evidence state only; no numeric score", "<noscript>"]) {
    assert.ok(html.includes(s), `missing UI string: ${s}`);
  }
});

/* ---------- 2) Influence Graph ---------- */

test("graph: full chain lanes present in order, empties marked empty", () => {
  const lanes = L.GRAPH_CHAIN.map((id) => L.graphNodeById(id).lane);
  assert.deepEqual([...lanes], ["Company / spender", "Lobbying firm", "Committee",
    "Politician", "Contributions", "Legislation", "Contract"]);
  assert.equal(L.graphNodeById("lobbying-firm").empty, true);
  assert.equal(L.graphNodeById("legislation").empty, true);
  assert.equal(L.graphNodeById("contract").empty, true);
  assert.equal(L.graphNodeById("nope"), null);
  assert.deepEqual([...L.validateGraph()], []);
});

test("graph: documented vs inferred vs not-established are distinct and honest", () => {
  const kinds = new Set(L.GRAPH_EDGES.map((e) => e.kind));
  assert.deepEqual([...kinds].sort(), ["documented", "inferred", "not-established"]);
  for (const edge of L.GRAPH_EDGES) {
    assert.ok(edge.evidence.length >= 1, `${edge.id} needs evidence`);
    for (const ref of edge.evidence) assert.ok(L.evidenceById(ref), `${edge.id} -> ${ref}`);
    assert.ok(L.graphNodeById(edge.from) && L.graphNodeById(edge.to));
    if (edge.kind !== "documented") {
      assert.match(edge.note, /does not establish|Not established/i, edge.id);
    }
    // No edge may claim causation.
    assert.doesNotMatch(edge.note + edge.label, /\bcaused\b|\bbought\b|\binfluenced the vote\b/i);
  }
  const committeeEdge = L.GRAPH_EDGES.find((e) => e.from === "committee" && e.to === "mejia" && e.kind === "documented");
  assert.ok(committeeEdge, "documented committee->Mejia edge");
  assert.ok(committeeEdge.evidence.includes("LL-EV-000009"));
});

test("graph UI: solid vs dashed styles plus word labels, edge detail opens evidence", () => {
  for (const s of ['id="influence-graph"', 'id="graph-chain"', 'id="edge-list"', 'id="edge-detail"',
                   "edge-documented", "edge-inferred", "edge-not-established",
                   "border-style:solid", "border-style:dashed",
                   "Documented (solid)", "Inferred lane (dashed)", "Not established / empty (dashed)",
                   "does not establish that the relationship exists", "nothing here claims causation",
                   "data-edge", "Open evidence for edge"]) {
    assert.ok(html.includes(s), `missing graph UI string: ${s}`);
  }
});

/* ---------- 3) Contradiction Detector ---------- */

test("contradictions: ELEC revision, period mismatches, missing Q4; all needs review", () => {
  const cons = L.detectContradictions();
  assert.ok(cons.length >= 5);
  for (const c of cons) {
    assert.equal(c.status, "Needs review", c.id);
    assert.ok(c.evidence.length >= 1);
    for (const ref of c.evidence) assert.ok(L.evidenceById(ref), `${c.id} -> ${ref}`);
  }
  const elec = cons.find((c) => /103\.01M vs\. revised \$104\.93M/.test(c.title));
  assert.ok(elec, "ELEC contradiction present");
  assert.match(elec.arithmetic, /\$1\.92M revision/);
  assert.match(elec.arithmetic, /\$5\.63M/);
  assert.ok(cons.some((c) => /Period mismatch/.test(c.title) && /2024/.test(c.title)));
  assert.ok(cons.some((c) => /Missing Q4 2026/.test(c.title)));
  assert.ok(cons.some((c) => /lower bound/i.test(c.title)));
  // Detector is deterministic.
  assert.deepEqual(L.detectContradictions(), L.detectContradictions());
});

test("contradiction UI present with needs-review pill", () => {
  for (const s of ['id="contradictions"', 'id="contradiction-list"', "Contradiction Detector",
                   "Needs review", "review-pill", "$103.01M versus revised $104.93M"]) {
    assert.ok(html.includes(s), `missing contradiction UI string: ${s}`);
  }
});

/* ---------- 4) Coverage / who's missing ---------- */

test("coverage: gaps named with why-it-matters and evidence refs", () => {
  assert.ok(L.COVERAGE_GAPS.length >= 8);
  const areas = L.COVERAGE_GAPS.map((g) => g.area).join(" | ");
  for (const s of ["Q4 2026", "Year-end FEC", "Lobbying firms", "Legislation", "Contracts",
                   "Committee assignments", "dark money"]) {
    assert.ok(areas.toLowerCase().includes(s.toLowerCase()), `gap missing: ${s}`);
  }
  for (const g of L.COVERAGE_GAPS) {
    assert.ok(g.missing && g.why, g.area);
    for (const ref of g.evidence) assert.ok(L.evidenceById(ref), `${g.area} -> ${ref}`);
  }
  for (const s of ['id="coverage"', 'id="coverage-body"', "who&rsquo;s missing", "never filled with an estimate"]) {
    assert.ok(html.includes(s), `missing coverage UI string: ${s}`);
  }
});

/* ---------- 5) Compare mode ---------- */

test("compare: spender vs spender arithmetic and completeness denominators", () => {
  const cmp = L.compareEntities("realtors", "chamber");
  assert.equal(cmp.comparable, true);
  approx(cmp.amountDiffM, 4.26, 1e-9);
  assert.equal(cmp.largerId, "realtors");
  assert.equal(cmp.a.amountM, 57.44);
  assert.equal(cmp.b.amountM, 53.18);
  assert.match(cmp.a.period, /Q1-Q3 2026/);
  assert.match(cmp.a.completeness.label, /^\d+ of \d+ fields loaded$/);
  assert.equal(cmp.a.completeness.total, cmp.a.fields.length);
  const top = L.compareEntities("top20", "realtors");
  approx(top.amountDiffM, 365.67 - 57.44, 1e-9);
  assert.equal(top.largerId, "top20");
});

test("compare: politician profiles honest about unloaded fields", () => {
  const mejia = L.entityProfile("mejia");
  assert.equal(mejia.amountM, null);
  assert.ok(mejia.fields.find((f) => f.label === "Committees").loaded);
  assert.match(mejia.fields.find((f) => f.label === "Committees").value, /Homeland Security/);
  assert.equal(mejia.fields.find((f) => /Donor/.test(f.label)).loaded, false);
  const mullock = L.entityProfile("mullock");
  assert.equal(mullock.fields.find((f) => f.label === "Committees").loaded, false);
  assert.ok(mullock.completeness.loaded < mejia.completeness.loaded);
  const booker = L.entityProfile("booker");
  assert.equal(booker.fields.find((f) => f.label === "Committees").loaded, false);
  assert.equal(L.entityProfile("unknown-entity"), null);
});

test("compare: cross-lane and same-entity comparisons refuse to rank", () => {
  const cross = L.compareEntities("realtors", "mejia");
  assert.equal(cross.comparable, false);
  assert.equal(cross.amountDiffM, null);
  assert.match(cross.note, /different lanes/);
  const pols = L.compareEntities("mejia", "booker");
  assert.equal(pols.comparable, false);
  assert.match(pols.note, /no money comparison/);
  const same = L.compareEntities("chamber", "chamber");
  assert.equal(same.same, true);
  assert.equal(same.comparable, false);
  assert.equal(L.compareEntities("realtors", "nope"), null);
});

test("compare UI: two labeled selects, live output, default pair", () => {
  for (const s of ['id="compare"', 'id="compare-a"', 'id="compare-b"', 'id="compare-output"',
                   'for="compare-a"', 'for="compare-b"', "Evidence completeness",
                   'compareA.value = "realtors"', 'compareB.value = "chamber"']) {
    assert.ok(html.includes(s), `missing compare UI string: ${s}`);
  }
});

/* ---------- page-level v1.1 integration ---------- */

test("nav, version, mobile and focus guards for the new sections", () => {
  for (const s of ['href="#evidence-trail"', 'href="#influence-graph"', 'href="#contradictions"',
                   'href="#coverage"', 'href="#compare"', "v1.1",
                   "minmax(min(100%,300px),1fr)", "flex-wrap:wrap", "select:focus-visible",
                   'name="viewport"']) {
    assert.ok(html.includes(s), `missing integration string: ${s}`);
  }
  // Every entity in compare has at least one evidence record.
  for (const id of Object.keys(L.ENTITIES)) {
    assert.ok((L.ENTITY_EVIDENCE[id] || []).length >= 1, `no evidence mapping for ${id}`);
    for (const ref of L.ENTITY_EVIDENCE[id]) assert.ok(L.evidenceById(ref));
  }
});

// Audit-critical invariants for the v1.2 (2026 Q1-Q3) build.
// Static-text tests only: reads index.html/README as text, never executes
// page JavaScript. Supersedes the Dec 22 Elle test that sliced the retired
// 2024 analyst (var SPENDERS=[ ... var INDUSTRIES=, TOTAL_LOBBYING_2024,
// 531.2/4400) out of the old single-file page; that dataset and those
// markers no longer exist in the shipped v1.2 page, so the critical cases
// are re-asserted against the current ENTITIES/analyzeQuery surface.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

describe("audit-critical analyst surface (v1.2)", () => {
  it("current spender entities loaded with 2026 Q1-Q3 amounts", () => {
    assert.match(html, /realtors: \{[^}]*amountM: 57\.44/);
    assert.match(html, /chamber: \{[^}]*amountM: 53\.18/);
    assert.match(html, /top20: \{[^}]*amountM: 365\.67/);
    assert.ok(!html.includes("var SPENDERS=["), "retired 2024 SPENDERS table must not return");
    assert.ok(!html.includes("TOTAL_LOBBYING_2024"), "retired 2024 total must not return");
  });
  it("top-20 arithmetic reproduces: share and average daily equivalent", () => {
    assert.equal(Math.round(365.67 / 4100 * 1000) / 10, 8.9);
    assert.equal(Math.round(365.67 / 273 * 100) / 100, 1.34);
    assert.match(html, /\$365\.67M[^<]*~\$4,100M/);
    assert.match(html, /average daily equivalent/i);
  });
  it("unsupported / bribery refusals present in analyst copy", () => {
    assert.match(html, /unsupported/i);
    assert.match(html, /bribery/i);
    assert.match(html, /Rules-based investigative analyst/);
    assert.doesNotMatch(html, /AI analyst/);
  });
  it("evidence states only, no percentage confidence", () => {
    assert.match(html, /Directly documented/);
    assert.match(html, /Not established/);
    assert.doesNotMatch(html, /confidence:?\s*\d+\s*%/i);
  });
  it("user input escaped before rendering", () => {
    assert.match(html, /function escapeHtml/);
    assert.match(html, /escapeHtml\(r\.asked\)/);
    assert.match(html, /escapeHtml\(name\)/);
  });
  it("mobile shell: viewport and aria present", () => {
    assert.match(html, /name="viewport"[^>]*width=device-width/);
    assert.ok((html.match(/aria-/g) || []).length >= 20);
  });
  it("source registry records carry id/cycle/retrieved/calculation", () => {
    const reg = JSON.parse(readFileSync(new URL("../data/source-registry.json", import.meta.url), "utf8"));
    assert.ok(reg.records.length >= 7);
    for (const r of reg.records) {
      assert.ok(r.id && r.cycle && r.url && r.calculation?.formula, r.id);
      assert.ok(r.retrievedAt || r.status === "awaiting-first-successful-refresh", r.id);
    }
  });
  it("README states limits beside claims", () => {
    assert.match(readme, /Correlation is not corruption/);
    assert.match(readme, /No legal conclusions/);
    assert.match(readme, /OpenSecrets/);
    assert.match(readme, /Federal Election Commission/);
  });
});

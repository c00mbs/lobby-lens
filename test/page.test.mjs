import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Page invariants: the shipped single-page app must keep its receipts and
// its limits, and must not quietly grow trackers.
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
const readme = readFileSync(new URL("../README.md", import.meta.url), "utf8");

describe("index.html invariants", () => {
  it("declares language and viewport", () => {
    assert.match(html, /<html lang="en">/);
    assert.match(html, /name="viewport"/);
  });
  it("cites its public-record sources", () => {
    assert.match(html, /opensecrets\.org/i);
    assert.match(html, /fec\.gov/i);
  });
  it("carries no analytics or tracker scripts", () => {
    assert.doesNotMatch(html, /google-analytics|googletagmanager|gtag\(|mixpanel|segment\.com|hotjar/i);
  });
  it("README states the limits beside the claims", () => {
    assert.match(readme, /Correlation is not corruption/);
    assert.match(readme, /No legal conclusions/);
    assert.match(readme, /OpenSecrets/);
    assert.match(readme, /Federal Election Commission/);
  });
});

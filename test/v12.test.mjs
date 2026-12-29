// Lobby Lens v1.2 part C — static-text tests only.
// Reads index.html as text; never executes page/repo JavaScript.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "index.html"), "utf8");

test("all 16 LL-EV records carry sourceUrl + sourceLabel, no bare homepage", () => {
  const urls = [...html.matchAll(/sourceUrl: "([^"]+)"/g)].map(m => m[1]);
  const labels = [...html.matchAll(/sourceLabel: "([^"]+)"/g)].map(m => m[1]);
  assert.equal(urls.length, 16);
  assert.equal(labels.length, 16);
  for (const u of urls) {
    assert.ok(u.startsWith("https://") || u.startsWith("#"), u);
    assert.ok(!/^https:\/\/[^/]+\/?$/.test(u), "bare homepage: " + u);
  }
  for (const l of labels) assert.ok(l.length > 20, l);
  for (let i = 1; i <= 16; i++) {
    const id = "LL-EV-" + String(i).padStart(6, "0");
    assert.ok(html.includes(`{ id: "${id}"`), id);
  }
});

test("exact source links: OpenSecrets article, LDA queries, FEC, ELEC, Clerk", () => {
  assert.ok(html.includes("https://www.opensecrets.org/news/2026/11/lobbying-spending-hits-q3-high-remains-on-pace-for-another-record-year/"));
  assert.ok(html.includes("registrant=National+Association+of+Realtors&report_year=2026"));
  assert.ok(html.includes("registrant=Chamber+of+Commerce+of+the+U.S.A.&report_year=2026"));
  assert.ok(html.includes("lda.gov/filings/public/filing/search/?report_year=2026")); // top-20 entry point
  assert.ok(html.includes("verification entry point"));
  assert.ok(html.includes("https://www.fec.gov/data/browse-data/"));
  assert.ok(html.includes("https://www.fec.gov/data/candidate/S4NJ00185/"));
  assert.ok(html.includes("https://www.elec.nj.gov/pdffiles/press_releases/pr_2026/pr_05042026.pdf"));
  assert.ok(html.includes("https://www.elec.nj.gov/pdffiles/press_releases/pr_2025/pr_03202025.pdf"));
  assert.ok(html.includes("https://clerk.house.gov/member_info/UOLM-120.pdf"));
  assert.ok(html.includes("https://clerk.house.gov/Members/M001246"));
  // no bare-homepage source links remain in register/SOURCES
  for (const bare of ['href="https://www.opensecrets.org"', 'href="https://lda.gov"',
                      'href="https://www.fec.gov"', 'href="https://www.elec.nj.gov"',
                      'href="https://clerk.house.gov"', 'url: "https://lda.gov"']) {
    assert.ok(!html.includes(bare), bare);
  }
});

test("evidence detail renders escaped, allowlisted source link", () => {
  assert.ok(html.includes("Exact source link"));
  assert.ok(html.includes("escapeHtml(safeSourceUrl(rec.sourceUrl))"));
  assert.ok(html.includes("escapeHtml(rec.sourceLabel)"));
  assert.ok(html.includes("function safeSourceUrl"));
  assert.ok(html.includes('return "#sources"'));
  assert.ok(html.includes("sourceUrl is a bare homepage"));
});

test("dataset version + pilot scope section", () => {
  assert.ok((html.match(/LL-2026Q3-20261228\.1/g) || []).length >= 4);
  assert.ok(html.includes('id="pilot-scope"'));
  assert.ok(html.includes("In scope for the pilot"));
  assert.ok(html.includes("Out of scope / empty"));
  assert.ok(html.includes("v1.2"));
});

test("XSS: escapeHtml on search/analyst, watchlist, evidence", () => {
  assert.ok(html.includes("escapeHtml(r.asked)"));            // search question
  assert.ok(html.includes("escapeHtml(safeSourceUrl(s.url))")); // analyst sources
  assert.ok(html.includes("escapeHtml(name)"));               // watchlist render
  assert.ok(html.includes("escapeHtml(rec.title)"));          // evidence detail
  assert.ok(html.includes("escapeHtml(rec.source)"));
  assert.ok(html.includes('.replace(/</g, "&lt;")'));
  assert.ok(html.includes('.replace(/"/g, "&quot;")'));
});

test("watchlist allowlist, length, and cap guards", () => {
  assert.ok(html.includes("WATCHLIST_MAX_ITEMS = 50"));
  assert.ok(html.includes("WATCHLIST_MAX_NAME_LENGTH = 80"));
  assert.ok(html.includes("WATCHLIST_NAME_PATTERN"));
  assert.ok(html.includes("function isValidWatchlistName"));
  assert.ok(html.includes('maxlength="80"'));
  assert.ok(html.includes("if (!isValidWatchlistName(clean)) return out;"));
});

test("comparison zero / missing / cross-lane guards", () => {
  assert.ok(html.includes("Cross-lane comparison"));
  assert.ok(html.includes("no difference is calculated and neither is ranked"));
  assert.ok(html.includes("missingAmount"));
  assert.ok(html.includes("never treated as zero"));
  assert.ok(html.includes("zeroAmount"));
  assert.ok(html.includes("no share is calculated from a zero denominator"));
  assert.ok(html.includes("var comparable = bothAmounts && sameLane && aId !== bId;"));
  assert.ok(html.includes("amountDiffM: comparable ?"));
  assert.ok(html.includes("totalM === 0) return null")); // calculateShare zero guard
  assert.ok(html.includes("days === 0) return null"));   // perDay zero guard
});

test("average daily equivalent wording; figures unchanged", () => {
  assert.ok(html.includes("Average daily equivalent"));
  assert.ok(html.includes("not spending on any actual day"));
  assert.ok(!html.includes("Per day:"));
  assert.ok(!html.includes("M per day"));
  for (const fig of ["~$4.1B","$365.67M","$57.44M","$53.18M","$531.2M","$4.46B",
                     "$104.93M","$103.01M","$110.56M","$15.02M","$1.34M","~8.9%","$4.26M"]) {
    assert.ok(html.includes(fig), fig);
  }
});

test("investigative priority score naming; no confidence %, no muse URL", () => {
  assert.ok(html.includes("No investigative priority score is calculated in this version"));
  assert.ok(html.includes("never a probability, never an influence finding"));
  assert.ok(!/confidence\s*[:=]?\s*\d+\s*%/i.test(html));
  assert.ok(!/muse\.ai/i.test(html));
});

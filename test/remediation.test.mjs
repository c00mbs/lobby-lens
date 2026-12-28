// Lobby Lens remediation tests.
// Extracts the pure logic script from ../index.html and runs it in a vm
// context with no DOM, so the exact code shipped in the page is what is tested.
// Run: node --test test/remediation.test.mjs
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

/* ---------- calculation arithmetic ---------- */

test("top-20 share: 365.67 / 4100 is about 8.9 percent", () => {
  approx(L.calculateShare(365.67, 4100), 8.9188, 0.001);
  assert.equal(L.calculateShare(365.67, 4100).toFixed(1), "8.9");
});

test("per-day: 4100 / 273 and 365.67 / 273", () => {
  approx(L.perDay(4100, 273), 15.0183, 0.001);
  approx(L.perDay(365.67, 273), 1.3395, 0.001);
});

test("spender shares and difference arithmetic", () => {
  approx(L.calculateShare(57.44, 4100), 1.401, 0.001);
  approx(L.calculateShare(53.18, 4100), 1.2971, 0.001);
  approx(57.44 - 53.18, 4.26, 1e-9);
});

test("NJ ELEC revision and year-over-year arithmetic", () => {
  approx(104.93 - 103.01, 1.92, 1e-9);
  approx(110.56 - 104.93, 5.63, 1e-9);
});

test("dark-money lower-bound share: 1300 / 4460 is more than about 29.1 percent", () => {
  approx(L.calculateShare(1300, 4460), 29.147, 0.001);
});

test("calculation helpers reject zero denominators instead of inventing a number", () => {
  assert.equal(L.calculateShare(10, 0), null);
  assert.equal(L.perDay(10, 0), null);
  assert.equal(L.rosterPercent(1, 0), null);
});

test("roster percent is only ever produced with numerator and denominator", () => {
  const r = L.rosterPercent(1, 5);
  assert.equal(r.label, "1/5 = 20%");
  assert.equal(L.rosterPercent(3, 3).label, "3/3 = 100%");
  assert.match(html, /1\/5 = 20%/);
});

/* ---------- evidence states / no invented precision ---------- */

test("the five evidence states are present verbatim", () => {
  assert.deepEqual([...L.EVIDENCE_STATES], [
    "Directly documented",
    "Calculated from documented figures",
    "Partially supported",
    "Unverified",
    "Not established",
  ]);
  for (const state of L.EVIDENCE_STATES) assert.ok(html.includes(state), state);
});

test("no hard-coded confidence percentage anywhere in the page", () => {
  assert.doesNotMatch(html, /confidence\s*[:=]?\s*\d+\s*%/i);
  assert.doesNotMatch(html, /\d+\s*%\s*confiden/i);
  assert.doesNotMatch(html, /confidence/i);
});

test("share is labeled approximate with a rounded denominator", () => {
  assert.match(html, /~8\.9%/);
  assert.match(html, /approximate, because the denominator is rounded/i);
  assert.match(html, /\$365\.67M &divide; ~\$4,100M/);
});

/* ---------- grader semantics ---------- */

test("all five toggles yield the exact honest verdict string", () => {
  assert.equal(L.graderVerdict([true, true, true, true, true]),
    "All five evidence requirements marked present");
  assert.equal(L.graderVerdict(5), "All five evidence requirements marked present");
  assert.equal(L.graderVerdict([true, true, false, false, false]),
    "2 of 5 evidence requirements marked present.");
  assert.equal(L.graderVerdict([]), "0 of 5 evidence requirements marked present.");
});

test("grader never claims a documented or verified connection", () => {
  assert.doesNotMatch(html, /verified connection/i);
  assert.doesNotMatch(html, /documented connection/i);
  assert.doesNotMatch(L.graderVerdict(5), /verif|documented|proven|caused/i);
  assert.match(html, /Disclaimer — read before citing a grade/);
  assert.equal((html.match(/class="grader-toggle"/g) || []).length, 5);
});

/* ---------- analyst: structure, multi-topic, pronoun, comparison, unsupported ---------- */

test("analyst answer carries the full required structure", () => {
  const r = L.analyzeQuery("How much did the Realtors spend?", L.createAnalystState());
  for (const key of ["asked", "understood", "recordsMatched", "established", "calculated", "unverified", "sourceLinks"]) {
    assert.ok(key in r, key);
  }
  assert.match(r.established.join(" "), /\$57\.44M/);
  assert.match(r.calculated.join(" "), /\$57\.44M \/ ~\$4,100M/);
  assert.ok(r.sourceLinks.some((s) => s.url.includes("opensecrets.org")));
});

test("multi-topic question addresses every topic raised", () => {
  const r = L.analyzeQuery(
    "How much did the Chamber spend, what committees is Mejia on, and what is the dark money figure?",
    L.createAnalystState());
  const all = [...r.established, ...r.unverified].join(" ");
  assert.match(all, /\$53\.18M/);
  assert.match(all, /Homeland Security/);
  assert.match(all, /\$4\.46B/);
  assert.ok(r.topics.includes("spending") && r.topics.includes("committees") && r.topics.includes("dark-money"));
});

test("pronoun reuses a single unambiguous prior subject", () => {
  const state = L.createAnalystState();
  L.analyzeQuery("Tell me about the Realtors", state);
  const r = L.analyzeQuery("How much did they spend?", state);
  assert.equal(r.clarification, null);
  assert.match(r.established.join(" "), /National Association of Realtors spent \$57\.44M/);
});

test("pronoun after two named subjects asks for clarification instead of guessing", () => {
  const state = L.createAnalystState();
  L.analyzeQuery("Compare the Realtors and the Chamber", state);
  const r = L.analyzeQuery("How much did they spend?", state);
  assert.ok(r.clarification, "must clarify");
  assert.match(r.clarification, /ambiguous/i);
  assert.equal(r.established.length, 0);
});

test("pronoun with no prior subject asks for clarification", () => {
  const r = L.analyzeQuery("How much did they spend?", L.createAnalystState());
  assert.ok(r.clarification);
});

test("subject change resets the pronoun antecedent", () => {
  const state = L.createAnalystState();
  L.analyzeQuery("How much did the Realtors spend?", state);
  L.analyzeQuery("What about Mejia?", state);
  const r = L.analyzeQuery("What committees is she on?", state);
  assert.equal(r.clarification, null);
  assert.match(r.established.join(" "), /Mejia \(NJ-11\): committees - Homeland Security; Small Business/);
  assert.doesNotMatch(r.established.join(" "), /Realtors/);
});

test("politician vs spender comparison is distinguished, not treated as like-for-like", () => {
  const r = L.analyzeQuery("Compare Booker and the Chamber", L.createAnalystState());
  assert.equal(r.comparison, "politician-vs-spender");
  assert.match(r.established.join(" "), /different kinds of records and are not directly comparable/);
  assert.match(r.unverified.join(" "), /No record loaded here links/);
});

test("spender vs spender comparison computes the difference with denominators", () => {
  const r = L.analyzeQuery("Compare the Realtors versus the Chamber", L.createAnalystState());
  assert.equal(r.comparison, "spender-vs-spender");
  assert.match(r.calculated.join(" "), /\$4\.26M/);
  assert.match(r.calculated.join(" "), /~\$4,100M/);
});

test("politician vs politician comparison shows seats and committees, no invented donor amounts", () => {
  const r = L.analyzeQuery("Compare Mullock and Mejia", L.createAnalystState());
  assert.equal(r.comparison, "politician-vs-politician");
  assert.match(r.established.join(" "), /NJ-2/);
  assert.match(r.established.join(" "), /NJ-11/);
  assert.match(r.unverified.join(" "), /No donor-amount comparison is loaded/);
});

test("unsupported question gets an explicit unsupported answer plus loaded scope, no generic fallback", () => {
  const r = L.analyzeQuery("What stocks did Booker trade last month?", L.createAnalystState());
  assert.equal(r.unsupported, true);
  assert.match(r.unverified.join(" "), /Unsupported/);
  assert.match(r.unverified.join(" "), /Loaded scope/);
  assert.equal(r.established.length, 0);
});

test("vote prediction about a named member-elect is unsupported, not a generic record dump", () => {
  const r = L.analyzeQuery("What will Hamawy vote for?", L.createAnalystState());
  assert.equal(r.unsupported, true);
  assert.match(r.unverified.join(" "), /vote prediction/);
  assert.equal(r.established.length, 0);
});

test("the word alert inside other text does not trigger the alerts topic", () => {
  const r = L.analyzeQuery("Realtors spend? alert(1)", L.createAnalystState());
  assert.ok(!r.topics.includes("alerts"));
  assert.match(r.established.join(" "), /\$57\.44M/);
});

test("unrecognized question is unsupported, not answered with filler", () => {
  const r = L.analyzeQuery("What is the weather in Vineland?", L.createAnalystState());
  assert.equal(r.unsupported, true);
  assert.ok(r.loadedScope.length >= 5);
});

test("partly unsupported multi-part question answers the supported part and flags the rest", () => {
  const r = L.analyzeQuery("How much did the Realtors spend, and did that cause the vote?", L.createAnalystState());
  assert.match(r.established.join(" "), /\$57\.44M/);
  assert.match(r.unverified.join(" "), /Unsupported part/);
});

test("Q4 and FEC year-end are empty with their January 2027 deadlines, never estimated", () => {
  const q4 = L.analyzeQuery("What was Q4 2026 lobbying?", L.createAnalystState());
  assert.match(q4.established.join(" "), /empty/);
  assert.match(q4.established.join(" "), /January 20, 2027/);
  const fec = L.analyzeQuery("What do the FEC year-end reports show?", L.createAnalystState());
  assert.match(fec.established.join(" "), /November 23, 2026/);
  assert.match(fec.unverified.join(" "), /January 31, 2027/);
});

test("user input is escaped before it can reach the page", () => {
  assert.equal(L.escapeHtml('<img src=x onerror="alert(1)">'),
    "&lt;img src=x onerror=&quot;alert(1)&quot;&gt;");
  assert.match(html, /escapeHtml\(r\.asked\)/);
  assert.match(html, /escapeHtml\(name\)/);
});

/* ---------- clipboard honest failure ---------- */

test("clipboard success is reported only when the write resolves", async () => {
  let written = null;
  const outcome = await L.copyText("hello", { writeText: async (t) => { written = t; } });
  assert.equal(outcome.ok, true);
  assert.equal(written, "hello");
});

test("clipboard rejection is an honest failure, never a false success", async () => {
  const outcome = await L.copyText("hello", {
    writeText: async () => { throw new Error("permission denied"); },
  });
  assert.equal(outcome.ok, false);
  assert.match(outcome.reason, /permission denied/);
});

test("missing clipboard API is an honest failure with a manual fallback in the page", async () => {
  assert.equal((await L.copyText("hello", undefined)).ok, false);
  assert.equal((await L.copyText("hello", {})).ok, false);
  assert.match(html, /Copy failed - nothing was copied/);
  assert.match(html, /clipboard-manual/);
});

/* ---------- watchlist persistence logic ---------- */

test("watchlist add dedupes case-insensitively and trims", () => {
  let list = L.addToWatchlist([], "  Booker (U.S. Senate, NJ) ");
  list = L.addToWatchlist(list, "booker (u.s. senate, nj)");
  list = L.addToWatchlist(list, "");
  assert.deepEqual(list, ["Booker (U.S. Senate, NJ)"]);
});

test("watchlist parse survives corrupt storage", () => {
  assert.deepEqual([...L.parseWatchlist('["Mejia (NJ-11)"]')], ["Mejia (NJ-11)"]);
  assert.deepEqual([...L.parseWatchlist("not json")], []);
  assert.deepEqual([...L.parseWatchlist('{"a":1}')], []);
  assert.deepEqual([...L.parseWatchlist(null)], []);
});

test("watchlist persistence, clear, and privacy note are wired in the page", () => {
  assert.match(html, /localStorage\.setItem/);
  assert.match(html, /localStorage\.removeItem/);
  assert.match(html, /id="watchlist-clear"/);
  assert.match(html, /Privacy note:/);
  assert.match(html, /never leaves this device/);
});

/* ---------- mandatory content ---------- */

test("2026 headline figures and dates are present", () => {
  for (const s of ["~$4.1B", "$365.67M", "$57.44M", "$53.18M", "273 days",
    "November 12, 2026", "January 20, 2027", "November 23, 2026", "January 31, 2027",
    "$531.2M", "historical baseline"]) {
    assert.ok(html.includes(s), s);
  }
});

test("NJ delegation-elect, Booker, and Mejia records are present", () => {
  for (const s of ["Mullock", "NJ-2", "Bennett", "NJ-7", "Hamawy", "NJ-12",
    "Booker", "Reelected", "January 3, 2027", "Unassigned",
    "Mejia", "NJ-11", "April 20, 2026", "Homeland Security", "Small Business"]) {
    assert.ok(html.includes(s), s);
  }
  assert.match(html, /newcomer donor files are empty/i);
});

test("NJ ELEC revised vs original and 2025 figures are labeled", () => {
  for (const s of ["$104.93M", "$103.01M", "$110.56M"]) assert.ok(html.includes(s), s);
  assert.match(html, /2024, revised/);
  assert.match(html, /2024, original \(superseded\)/);
});

test("dark money figures and terminology distinction are present", () => {
  for (const s of ["$4.46B", "&gt;$1.3B", "lower bound",
    "Undisclosed ultimate source", "Immediate-source disclosure"]) {
    assert.ok(html.includes(s), s);
  }
});

test("sources table carries period, publication/retrieval/revision, and the five source URLs", () => {
  for (const url of ["lda.gov", "fec.gov", "opensecrets.org", "elec.nj.gov", "clerk.house.gov"]) {
    assert.ok(html.includes(url), url);
  }
  assert.match(html, /Publication \/ retrieval \/ revision/);
  assert.match(html, /Period covered/);
});

test("privacy is local-only and alerts distinguish historical, rules, and live-not-delivered", () => {
  assert.match(html, /Local-only/);
  assert.match(html, /Historical records/);
  assert.match(html, /<h3>Rules<\/h3>/);
  assert.match(html, /Live alerts/);
  assert.match(html, /Not delivered/);
});

test("accessibility: labels, focus styles, and aria-live regions", () => {
  assert.ok((html.match(/aria-live="polite"/g) || []).length >= 3);
  assert.match(html, /<label for="analyst-input">/);
  assert.match(html, /<label for="watchlist-input">/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /aria-label="Analyst answer"/);
});

test("brand: layered blues, platinum, gold-foil gradient, cursive signature, no banned elements", () => {
  assert.match(html, /--gold-foil:linear-gradient/);
  assert.match(html, /#0b2a4a/);
  assert.match(html, /#123f6b/);
  assert.match(html, /#e5e8ec/);
  assert.match(html, /class="signature">Stephanie</);
  assert.match(html, /cursive/);
  assert.doesNotMatch(html, /mustard/i);
  assert.doesNotMatch(html, /muse\.ai/i);
  assert.doesNotMatch(html, /cartoon/i);
});

/* ---------- mobile overflow: CSS assertions (no browser in this environment) ---------- */

test("mobile overflow guards are present in CSS", () => {
  assert.match(html, /\*\{box-sizing:border-box\}/);
  assert.match(html, /overflow-x:hidden/);
  assert.match(html, /width:min\(1120px,100%\)/);
  assert.match(html, /grid-template-columns:repeat\(auto-fit,minmax\(min\(100%,240px\),1fr\)\)/);
  assert.match(html, /\.table-scroll\{overflow-x:auto/);
  assert.match(html, /@media \(max-width:640px\)/);
  assert.match(html, /img,svg,table\{max-width:100%\}/);
  assert.match(html, /overflow-wrap:break-word/);
  assert.match(html, /<meta name="viewport" content="width=device-width, initial-scale=1">/);
});

/**
 * tests/run.mjs — zero-dependency unit tests for the pure-logic modules.
 *
 * Only text.js and pacing.js are tested here: they have no DOM/browser deps,
 * so they import cleanly into Node. (storage/reader/ui need a browser.)
 *
 * Run:   node tests/run.mjs
 * Exits non-zero if any assertion fails, so it works in CI / pre-commit.
 */
import assert from "node:assert/strict";
import text from "../js/text.js";
import pacing from "../js/pacing.js";
import rsvpFormat from "../js/rsvp-format.js";

let passed = 0;
const tests = [];
const test = (name, fn) => tests.push({ name, fn });

// --- text.tokenize -----------------------------------------------------------
test("tokenize splits on whitespace", () => {
  const w = text.tokenize("the quick brown fox");
  assert.equal(w.length, 4);
  assert.deepEqual(w.map((t) => t.text), ["the", "quick", "brown", "fox"]);
});

test("tokenize collapses extra spaces/newlines", () => {
  assert.equal(text.tokenize("a   b\n\tc").length, 3);
});

test("tokenize marks paragraph ends (blank line) but not the last", () => {
  const w = text.tokenize("one two\n\nthree four");
  assert.equal(w[1].paraEnd, true);   // "two" ends para 1
  assert.equal(w[3].paraEnd, false);  // "four" is the final word
});

test("tokenize handles empty input", () => {
  assert.equal(text.tokenize("").length, 0);
  assert.equal(text.tokenize("   \n\n  ").length, 0);
});

// --- text.tokenize: connector splitting (slash / dash / period / backslash) --
const texts = (s) => text.tokenize(s).map((t) => t.text);

test("splits slash-joined words, keeping the slash on the left", () => {
  assert.deepEqual(texts("and/or"), ["and/", "or"]);
  assert.deepEqual(texts("read/write/execute"), ["read/", "write/", "execute"]);
});

test("splits hyphen-joined words", () => {
  assert.deepEqual(texts("well-known"), ["well-", "known"]);
  assert.deepEqual(texts("state-of-the-art"), ["state-", "of-", "the-", "art"]);
});

test("removes em dashes entirely (app rule) and splits the words", () => {
  assert.deepEqual(texts("yes—no"), ["yes", "no"]);   // glued by an em dash
  assert.deepEqual(texts("a — b"), ["a", "b"]);        // spaced em dash
  // No token ever contains an em dash.
  assert.ok(!text.tokenize("up—down—sideways").some((t) => t.text.includes("—")));
});

test("splits a period with no space between words", () => {
  assert.deepEqual(texts("end.Next"), ["end.", "Next"]);
  assert.deepEqual(texts("U.S.A."), ["U.", "S.", "A."]);
});

test("splits backslash-joined words", () => {
  assert.deepEqual(texts("path\\file"), ["path\\", "file"]);
});

test("does NOT split numbers, ranges, or trailing punctuation", () => {
  assert.deepEqual(texts("3.14"), ["3.14"]);          // decimal
  assert.deepEqual(texts("1990-2000"), ["1990-2000"]); // year range
  assert.deepEqual(texts("12/25"), ["12/25"]);         // date
  assert.deepEqual(texts("Hello."), ["Hello."]);       // sentence-final period
  assert.deepEqual(texts("-5"), ["-5"]);               // leading sign
});

test("collapses a run of connectors (ellipsis without spaces)", () => {
  assert.deepEqual(texts("wait...what"), ["wait...", "what"]);
});

// --- text.pivotIndex (ORP) ---------------------------------------------------
test("pivotIndex follows the length thresholds", () => {
  assert.equal(text.pivotIndex(1), 0);
  assert.equal(text.pivotIndex(5), 1);
  assert.equal(text.pivotIndex(9), 2);
  assert.equal(text.pivotIndex(13), 3);
  assert.equal(text.pivotIndex(20), 4);
});

// --- pacing.delayFor ---------------------------------------------------------
const allOn = {
  wpm: 300, punct: true, long: true, cplx: true, para: true,
};
const base = 60000 / 300; // 200ms

test("plain word gets the base interval", () => {
  assert.equal(pacing.delayFor([{ text: "cat" }], allOn), base);
});

test("sentence-ending punctuation adds delay", () => {
  assert.ok(pacing.delayFor([{ text: "end." }], allOn) > base);
});

test("disabling a delay removes its effect", () => {
  const off = { ...allOn, punct: false };
  assert.equal(pacing.delayFor([{ text: "end." }], off), base);
});

test("long words add delay only when enabled", () => {
  const word = [{ text: "extraordinary" }];
  assert.ok(pacing.delayFor(word, allOn) > base);
  assert.ok(pacing.delayFor(word, { ...allOn, long: false, cplx: false }) === base);
});

test("paragraph end adds the biggest pause", () => {
  const d = pacing.delayFor([{ text: "word", paraEnd: true }], allOn);
  assert.equal(d, base * (1 + pacing.WEIGHTS.paragraph));
});

// --- rsvp-format: detect / build / parse / round-trip ------------------------
test("looksLikeRsvp detects the @rsvp header only", () => {
  assert.equal(rsvpFormat.looksLikeRsvp("@rsvp 1\n@title X\n@para\nhi"), true);
  assert.equal(rsvpFormat.looksLikeRsvp("just some plain text"), false);
});

test("toRsvp emits the header, title, and one @para block per paragraph", () => {
  const doc = rsvpFormat.toRsvp({ title: "My Doc", text: "One two.\n\nThree four." });
  const lines = doc.split("\n");
  assert.equal(lines[0], "@rsvp 1");
  assert.equal(lines[1], "@title My Doc");
  assert.ok(doc.includes("@para\nOne two."));
  assert.ok(doc.includes("@para\nThree four."));
});

test("parseRsvp recovers title/author and drops directives", () => {
  const doc = "@rsvp 1\n@title Hello\n@author Me\n@para\nFirst para.\n@para\nSecond para.";
  const r = rsvpFormat.parseRsvp(doc);
  assert.equal(r.title, "Hello");
  assert.equal(r.author, "Me");
  assert.equal(r.text, "First para.\n\nSecond para.");
  assert.ok(!r.text.includes("@"));
});

test("parseRsvp turns @chapter into a readable paragraph", () => {
  const r = rsvpFormat.parseRsvp("@rsvp 1\n@chapter Intro\n@para\nBody text.");
  assert.equal(r.text, "Intro\n\nBody text.");
});

test("text → rsvp → text round-trips", () => {
  const original = "Alpha beta gamma.\n\nDelta epsilon.";
  const back = rsvpFormat.parseRsvp(rsvpFormat.toRsvp({ title: "T", text: original }));
  assert.equal(back.title, "T");
  assert.equal(back.text, original);
});

// --- run ---------------------------------------------------------------------
let failed = 0;
for (const { name, fn } of tests) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (err) {
    failed++;
    console.error(`  ✗ ${name}\n    ${err.message}`);
  }
}
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);

/**
 * text.js — pure text helpers: tokenizing and ORP pivot calculation.
 *
 * No DOM, no browser APIs — pure functions, so they're unit-tested by
 * /tests/run.mjs. Exposed as RSVP.text in the browser and via module.exports
 * in Node.
 */
(function () {
  "use strict";

  // App rule: em dashes (—, U+2014) are never shown to the reader. They're
  // replaced with a space during tokenizing, which both hides them and splits
  // any words they joined. See CLAUDE.md "No em dashes shown to the user".
  const EM_DASH = /—/g;

  // Characters that can glue two words together with no space: forward slash,
  // backslash, period, hyphen, en dash. (Hyphen is last so it's a literal in
  // the class, not a range. Em dash is NOT here — it's stripped above.)
  const CONNECTOR = /[\\/.–-]/;
  const LETTER = /\p{L}/u;

  /**
   * Split one whitespace-token at interior connectors so glued words become
   * separate frames — e.g. "and/or" → ["and/", "or"], "well-known" →
   * ["well-", "known"], "end.Next" → ["end.", "Next"].
   *
   * A connector run is only split when it is *interior* (has characters on both
   * sides) and at least one neighbor is a letter. That keeps decimals ("3.14"),
   * number ranges/dates ("1990-2000", "12/25"), and trailing punctuation
   * ("Hello.") intact. The connector stays attached to the left piece, which
   * also preserves pacing (that piece still "ends" with a period/dash).
   *
   * @param {string} token
   * @returns {string[]}
   */
  function splitConnectors(token) {
    const parts = [];
    let start = 0;
    let i = 0;

    while (i < token.length) {
      if (!CONNECTOR.test(token[i])) { i++; continue; }

      // Consume the whole run of connector characters (handles "...", "//").
      let j = i;
      while (j < token.length && CONNECTOR.test(token[j])) j++;

      const prev = token[i - 1];
      const next = token[j];
      const interior = prev !== undefined && next !== undefined;
      const letterAdjacent = (prev && LETTER.test(prev)) || (next && LETTER.test(next));

      if (interior && letterAdjacent) {
        parts.push(token.slice(start, j)); // keep the connector on the left
        start = j;
      }
      i = j;
    }

    if (start < token.length) parts.push(token.slice(start));
    return parts.length ? parts : [token];
  }

  /**
   * Split raw text into word tokens, marking paragraph boundaries.
   * Paragraphs are separated by a blank line (one or more), matching how the
   * paste box and most plain-text / .md files are formatted. Each whitespace
   * token is further split by {@link splitConnectors} so slash/dash/period-
   * joined words read one at a time.
   *
   * @param {string} raw
   * @returns {Token[]}
   */
  function tokenize(raw) {
    const words = [];
    const cleaned = String(raw).replace(/\r\n/g, "\n").replace(EM_DASH, " ");
    const paragraphs = cleaned.split(/\n\s*\n+/);

    paragraphs.forEach((para, pi) => {
      const tokens = para.split(/\s+/).filter(Boolean);
      tokens.forEach((t, ti) => {
        const pieces = splitConnectors(t);
        pieces.forEach((piece, qi) => {
          words.push({
            text: piece,
            // Mark the last piece of the last word of every paragraph except
            // the final one, so pacing can add a pause between paragraphs.
            paraEnd:
              ti === tokens.length - 1 &&
              qi === pieces.length - 1 &&
              pi < paragraphs.length - 1,
          });
        });
      });
    });

    return words;
  }

  /**
   * Optimal Recognition Point (ORP) — the letter index a reader's eye should
   * land on. The whole word is positioned so this letter sits at screen
   * center. Thresholds follow the common Spritz-style mapping.
   *
   * @param {number} len  Word length.
   * @returns {number}    0-based index of the pivot letter.
   */
  function pivotIndex(len) {
    if (len <= 1) return 0;
    if (len <= 5) return 1;
    if (len <= 9) return 2;
    if (len <= 13) return 3;
    return 4;
  }

  const api = { tokenize, pivotIndex };

  // Browser global
  if (typeof window !== "undefined") {
    window.RSVP = window.RSVP || {};
    window.RSVP.text = api;
  }
  // Node (tests)
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();

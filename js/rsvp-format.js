/**
 * rsvp-format.js — convert between plain text and the RSVP Nano `.rsvp` format.
 *
 * Pure functions (no DOM), so they're unit-tested in /tests/run.mjs and exported
 * via module.exports for Node. The app's em-dash rule is NOT applied here (this
 * module stays policy-free and faithful); ui.js handles that on export.
 *
 * The `.rsvp` format is plain UTF-8 text with `@directive` lines (matching the
 * project's demo file docs/demo-books/european-letter-demo.rsvp):
 *
 *   @rsvp 1            format version (also the "magic" first line)
 *   @title  <text>     book title
 *   @author <text>     optional
 *   @chapter <text>    chapter heading
 *   @para              start of a paragraph; prose follows on the next line(s)
 *   <prose...>         paragraph body
 *
 * Unknown @directives (e.g. @source) are ignored on import.
 *
 * Exposed as RSVP.rsvpFormat.
 */
(function () {
  "use strict";

  // Optional leading BOM (﻿), then the @rsvp header.
  const MAGIC = /^﻿?@rsvp\b/;

  /** True if `raw` looks like a .rsvp document (starts with the @rsvp header). */
  function looksLikeRsvp(raw) {
    return MAGIC.test(String(raw));
  }

  /** Collapse whitespace and trim — directives and paragraphs are single-line. */
  function oneLine(s) {
    return String(s).replace(/\s+/g, " ").trim();
  }

  /**
   * Build a .rsvp document from plain text. Paragraphs are detected by blank
   * lines (the same convention the reader uses) and each becomes a @para block.
   *
   * @param {{title?:string, author?:string, text:string}} input
   * @returns {string} The .rsvp file contents.
   */
  function toRsvp({ title, author, text }) {
    const lines = ["@rsvp 1"];
    if (title) lines.push("@title " + oneLine(title));
    if (author) lines.push("@author " + oneLine(author));

    String(text)
      .replace(/\r\n/g, "\n")
      .split(/\n\s*\n+/)
      .map(oneLine)
      .filter(Boolean)
      .forEach((para) => {
        lines.push("@para");
        lines.push(para);
      });

    return lines.join("\n") + "\n";
  }

  /**
   * Parse a .rsvp document into a title/author plus plain prose, with
   * paragraphs separated by blank lines so it flows straight into tokenize().
   * @chapter headings become their own short paragraph (so you read them).
   *
   * @param {string} raw
   * @returns {{title:string, author:string, text:string}}
   */
  function parseRsvp(raw) {
    const out = { title: "", author: "" };
    const paragraphs = [];
    let current = [];

    const flush = () => {
      const joined = oneLine(current.join(" "));
      if (joined) paragraphs.push(joined);
      current = [];
    };

    String(raw)
      .replace(/^﻿/, "")
      .replace(/\r\n/g, "\n")
      .split("\n")
      .forEach((line) => {
        const m = /^@(\w+)\s*(.*)$/.exec(line);
        if (!m) { current.push(line); return; }

        const key = m[1].toLowerCase();
        const val = m[2].trim();
        if (key === "title") out.title = val;
        else if (key === "author") out.author = val;
        else if (key === "chapter") { flush(); if (val) paragraphs.push(val); }
        else if (key === "para") { flush(); if (val) current.push(val); }
        // @rsvp, @source, or anything unknown: ignore.
      });
    flush();

    out.text = paragraphs.join("\n\n");
    return out;
  }

  const api = { looksLikeRsvp, toRsvp, parseRsvp };
  if (typeof window !== "undefined") {
    window.RSVP = window.RSVP || {};
    window.RSVP.rsvpFormat = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();

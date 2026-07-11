/**
 * namespace.js — global namespace, default settings, and shared type defs.
 *
 * This project deliberately uses classic <script> files attached to a single
 * `RSVP` global (not ES modules) so the app runs by double-clicking
 * index.html over file://. ES modules are blocked by browser CORS rules on
 * file:// — see CLAUDE.md "Why classic scripts".
 *
 * Load order (see index.html): namespace → storage → text → pacing → reader
 * → sample → ui → main. Each file extends the `RSVP` object below.
 *
 * Pure-logic files (text.js, pacing.js) also export via module.exports so the
 * Node tests in /tests can require them without a DOM.
 *
 * @typedef {Object} Token        A single tokenized word.
 * @property {string}  text       The word, including any trailing punctuation.
 * @property {boolean} paraEnd    True if this word ends a paragraph.
 *
 * @typedef {Object} Settings     User-tunable reading settings (persisted).
 * @property {number}  wpm        Words per minute (100–1000).
 * @property {number}  size       Reader font size in px.
 * @property {number}  tracking   Letter spacing in px.
 * @property {string}  font       CSS font-family value.
 * @property {string}  theme      "dark" | "light" | "sepia".
 * @property {number}  chunk      Words shown per frame (1–4).
 * @property {boolean} focusOn    Red ORP focus highlight on/off.
 * @property {boolean} guidesOn   Vertical focus guides on/off.
 * @property {boolean} punct      Extra delay after punctuation.
 * @property {boolean} long       Extra delay on long words.
 * @property {boolean} cplx       Extra delay on complex words (numbers/length).
 * @property {boolean} para       Extra pause at paragraph breaks.
 *
 * @typedef {Object} Frame        One render frame emitted by the Reader.
 * @property {Token[]} group      The word(s) to show this frame.
 * @property {number}  index      Index of the first word in `group`.
 * @property {number}  total      Total word count.
 * @property {string}  title      Current text title.
 */
(function () {
  "use strict";

  const root =
    typeof window !== "undefined" ? window
    : typeof globalThis !== "undefined" ? globalThis
    : this;

  const RSVP = (root.RSVP = root.RSVP || {});

  /** @type {Settings} Default settings, used on first run and on reset. */
  RSVP.defaults = {
    wpm: 350,
    size: 64,
    tracking: 0,
    font: "Lora, serif",
    theme: "dark",
    chunk: 1,
    focusOn: true,
    guidesOn: true,
    punct: true,
    long: true,
    cplx: true,
    para: true,
  };
})();

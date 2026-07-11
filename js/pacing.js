/**
 * pacing.js — how long each frame stays on screen.
 *
 * Pure function (no DOM), unit-tested by /tests/run.mjs. This is the single
 * place that decides timing, mirroring the RSVP Nano device's pacing options.
 * Tune the multipliers here to change the "feel" of the reader.
 *
 * Exposed as RSVP.pacing in the browser and via module.exports in Node.
 */
(function () {
  "use strict";

  /**
   * Extra-delay multipliers added on top of the base WPM interval. Each is a
   * fraction of one base interval (e.g. 1.1 ≈ one extra word's worth of time).
   * Kept as a named table so they're easy to find and tweak.
   */
  const WEIGHTS = {
    longWord: 0.45,     // word of 9+ letters
    hasNumber: 0.35,    // contains a digit
    veryLong: 0.25,     // overall group text 13+ chars
    minorPunct: 0.55,   // , ; : ) ] " ' at end
    sentenceEnd: 1.1,   // . ! ? … at end
    dash: 0.4,          // — – - at end
    paragraph: 1.6,     // group ends a paragraph
  };

  /**
   * Compute how long (ms) to display a group of words.
   *
   * @param {Token[]} group       The word(s) shown this frame.
   * @param {Settings} settings   Current settings (wpm + which delays are on).
   * @returns {number}            Delay in milliseconds.
   */
  function delayFor(group, settings) {
    const base = 60000 / settings.wpm;     // ms per word at the chosen WPM
    let mult = 1;

    const last = group[group.length - 1];
    const tail = last.text;
    const joined = group.map((t) => t.text).join(" ");

    if (settings.long) {
      const letters = tail.replace(/[^\p{L}\p{N}]/gu, "").length;
      if (letters >= 9) mult += WEIGHTS.longWord;
    }

    if (settings.cplx) {
      if (/\d/.test(joined)) mult += WEIGHTS.hasNumber;
      if (joined.length >= 13) mult += WEIGHTS.veryLong;
    }

    if (settings.punct) {
      if (/[,;:)\]"”']$/.test(tail)) mult += WEIGHTS.minorPunct;
      if (/[.!?…]$/.test(tail)) mult += WEIGHTS.sentenceEnd;
      if (/[—–-]$/.test(tail)) mult += WEIGHTS.dash;
    }

    if (settings.para && group.some((t) => t.paraEnd)) {
      mult += WEIGHTS.paragraph;
    }

    return base * mult;
  }

  const api = { delayFor, WEIGHTS };

  if (typeof window !== "undefined") {
    window.RSVP = window.RSVP || {};
    window.RSVP.pacing = api;
  }
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})();

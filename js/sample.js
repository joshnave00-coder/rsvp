/**
 * sample.js — the built-in demo passage (Load sample button / first run).
 * Kept separate so prose edits don't touch logic. Exposed as RSVP.sample.
 */
(function () {
  "use strict";

  const RSVP = (window.RSVP = window.RSVP || {});

  RSVP.sample = {
    title: "Sample · The Velocity of Reading",
    text:
      "Rapid serial visual presentation, or RSVP, shows you one word at a time in a fixed spot on the screen. " +
      "Because your eyes no longer jump from word to word, you save the tiny pauses that normal reading spends on movement.\n\n" +
      "The red letter in each word marks the optimal recognition point. Resting your focus there helps your brain identify " +
      "the whole word a little faster. Start around 300 words per minute, get comfortable, then nudge the speed up.\n\n" +
      "This local reader recreates the experience of the RSVP Nano device on your computer. Load any text file, paste a " +
      "chapter, and tune the pacing until it feels effortless. Happy reading!",
  };
})();

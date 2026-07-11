/**
 * main.js — entry point. Loaded last; boots the UI once the DOM is parsed.
 * Keep this tiny: all real wiring lives in ui.js.
 */
(function () {
  "use strict";
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => window.RSVP.UI.init());
  } else {
    window.RSVP.UI.init();
  }
})();

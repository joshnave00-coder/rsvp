/**
 * storage.js — localStorage persistence for settings and reading progress.
 *
 * Browser-only (uses localStorage). Every read is wrapped in try/catch so the
 * app still works in private-mode / storage-disabled browsers — it just won't
 * remember anything between sessions.
 *
 * Exposed as RSVP.storage.
 */
(function () {
  "use strict";

  const RSVP = (window.RSVP = window.RSVP || {});

  const SETTINGS_KEY = "rsvp.settings.v1";
  const PROGRESS_KEY = "rsvp.progress.v1";

  const storage = {
    /**
     * Load saved settings merged over defaults (so new settings keys added in
     * a later version get sane values for existing users).
     * @returns {Settings}
     */
    loadSettings() {
      try {
        const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY));
        if (saved && typeof saved === "object") {
          return { ...RSVP.defaults, ...saved };
        }
      } catch (_) {}
      return { ...RSVP.defaults };
    },

    /** @param {Settings} settings */
    saveSettings(settings) {
      try {
        localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch (_) {}
    },

    /**
     * @returns {{title:string,index:number,words:Token[]}|null}
     *   The last reading session, or null if none/invalid.
     */
    loadProgress() {
      try {
        const p = JSON.parse(localStorage.getItem(PROGRESS_KEY));
        if (p && Array.isArray(p.words) && p.words.length) {
          return {
            title: p.title || "",
            index: Math.min(p.index || 0, p.words.length - 1),
            words: p.words,
          };
        }
      } catch (_) {}
      return null;
    },

    /** @param {{title:string,index:number,words:Token[]}} progress */
    saveProgress(progress) {
      try {
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
      } catch (_) {}
    },
  };

  RSVP.storage = storage;
})();

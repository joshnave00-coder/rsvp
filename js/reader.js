/**
 * reader.js — the RSVP playback engine.
 *
 * Holds the words + current position and drives the word-by-word loop using
 * pacing.delayFor. It is intentionally DOM-free: it emits frames and state
 * changes through callbacks, and the UI layer (ui.js) decides how to draw
 * them. That separation keeps rendering swappable and the engine testable.
 *
 * Exposed as RSVP.Reader (a class).
 */
(function () {
  "use strict";

  const RSVP = (window.RSVP = window.RSVP || {});

  class Reader {
    /**
     * @param {Object}   opts
     * @param {() => Settings}        opts.getSettings    Returns live settings.
     * @param {(frame: Frame) => void} opts.onFrame       Render one frame.
     * @param {(playing: boolean) => void} [opts.onStateChange]  Play/pause.
     * @param {(p: {title:string,index:number,words:Token[]}) => void} [opts.onProgress]
     *        Called when position changes, so the caller can persist it.
     */
    constructor(opts) {
      this.getSettings = opts.getSettings;
      this.onFrame = opts.onFrame || (() => {});
      this.onStateChange = opts.onStateChange || (() => {});
      this.onProgress = opts.onProgress || (() => {});

      /** @type {Token[]} */ this.words = [];
      this.index = 0;
      this.title = "";
      this.playing = false;
      this._timer = null;
    }

    get total() {
      return this.words.length;
    }

    /**
     * Load a new text and reset to the start.
     * @param {Token[]} words
     * @param {string}  title
     */
    setWords(words, title) {
      this.pause();
      this.words = words || [];
      this.index = 0;
      this.title = title || "Untitled";
      this._emitFrame();
      this._emitProgress();
    }

    /** Restore a previous session without resetting position. */
    restore({ words, index, title }) {
      this.pause();
      this.words = words || [];
      this.index = Math.max(0, Math.min(index || 0, this.words.length - 1));
      this.title = title || "Untitled";
      this._emitFrame();
    }

    play() {
      if (!this.total) return;
      if (this.index >= this.total - 1) this.index = 0; // replay from start
      this.playing = true;
      this.onStateChange(true);
      this._tick();
    }

    pause() {
      this.playing = false;
      clearTimeout(this._timer);
      this._timer = null;
      this.onStateChange(false);
      this._emitProgress();
    }

    toggle() {
      this.playing ? this.pause() : this.play();
    }

    /**
     * Move by `delta` words (negative = back). Pauses first so manual stepping
     * always lands on a stable frame.
     * @param {number} delta
     */
    jump(delta) {
      this.pause();
      this.seek(this.index + delta);
    }

    /** Jump to an absolute word index (clamped). Used by the progress bar. */
    seek(i) {
      this.index = Math.max(0, Math.min(this.total - 1, i || 0));
      this._emitFrame();
      this._emitProgress();
    }

    restart() {
      this.pause();
      this.seek(0);
    }

    // --- internals --------------------------------------------------------

    /** Advance one frame and schedule the next, respecting pacing. */
    _tick() {
      if (!this.playing) return;
      if (this.index >= this.total) return this.pause();

      this._emitFrame();

      const chunk = this.getSettings().chunk || 1;
      const group = this.words.slice(this.index, this.index + chunk);
      const delay = RSVP.pacing.delayFor(group, this.getSettings());

      this.index += chunk;

      if (this.index >= this.total) {
        // Hold the final frame for its delay, then stop on the last word.
        this._timer = setTimeout(() => {
          this.index = this.total - 1;
          this.pause();
          this._emitFrame();
        }, delay);
        return;
      }

      this._emitProgress();
      this._timer = setTimeout(() => this._tick(), delay);
    }

    _emitFrame() {
      const chunk = this.getSettings().chunk || 1;
      this.onFrame({
        group: this.words.slice(this.index, this.index + chunk),
        index: this.index,
        total: this.total,
        title: this.title,
      });
    }

    _emitProgress() {
      this.onProgress({ title: this.title, index: this.index, words: this.words });
    }
  }

  RSVP.Reader = Reader;
})();

/**
 * ui.js — DOM glue: owns the settings object, applies them to CSS, renders
 * frames from the Reader, and wires up every control, keyboard shortcut, and
 * file/paste loader.
 *
 * This is the only file that touches the DOM (besides index.html's markup).
 * Pure logic lives in text.js / pacing.js; playback in reader.js. Exposed as
 * RSVP.UI with a single init() entry point called by main.js.
 */
(function () {
  "use strict";

  const RSVP = (window.RSVP = window.RSVP || {});
  const $ = (id) => document.getElementById(id);

  RSVP.UI = { init };

  function init() {
    /** @type {Settings} */
    let settings = RSVP.storage.loadSettings();

    // Cache every element we touch, once.
    const els = {
      word: $("word"),
      left: document.querySelector("#word .left"),
      pivot: document.querySelector("#word .pivot"),
      right: document.querySelector("#word .right"),
      meta: $("readerMeta"),
      progress: $("progress"),
      play: $("playBtn"),
      stat: $("statPill"),
      lib: $("libraryName"),
      // pacing
      wpm: $("wpm"), wpmVal: $("wpmVal"), wpmLabel: $("wpmLabel"),
      chunk: $("chunk"), chunkVal: $("chunkVal"),
      punct: $("punctDelay"), long: $("longDelay"),
      cplx: $("cplxDelay"), para: $("paraDelay"),
      // typography
      font: $("font"), size: $("size"), sizeVal: $("sizeVal"),
      tracking: $("tracking"), trackVal: $("trackVal"),
      focusOn: $("focusOn"), guidesOn: $("guidesOn"), theme: $("theme"),
      guides: document.querySelectorAll(".guide"),
    };

    // --- The playback engine ---------------------------------------------
    const reader = new RSVP.Reader({
      getSettings: () => settings,
      onFrame: renderFrame,
      onStateChange: (playing) => { els.play.textContent = playing ? "Pause" : "Play"; },
      onProgress: (p) => RSVP.storage.saveProgress(p),
    });

    // --- Rendering --------------------------------------------------------

    /**
     * Draw one frame: split the word(s) at the ORP pivot and pin that letter
     * to center by giving the left/right spans equal min-widths.
     * @param {Frame} frame
     */
    function renderFrame(frame) {
      const { group, index, total, title } = frame;

      els.progress.max = Math.max(0, total - 1);
      els.progress.value = index;
      els.stat.textContent = total ? `${Math.min(index + 1, total)} / ${total} words` : "0 / 0 words";

      if (!total || !group.length) {
        els.left.textContent = els.pivot.textContent = els.right.textContent = "";
        els.meta.textContent = "Load some text to begin";
        return;
      }

      const joined = group.map((g) => g.text).join(" ");
      const p = RSVP.text.pivotIndex(group[0].text.length);
      els.left.textContent = joined.slice(0, p);
      els.pivot.textContent = joined.slice(p, p + 1);
      els.right.textContent = joined.slice(p + 1);

      // Balance the two sides so the pivot stays centered.
      const side = Math.max(els.left.textContent.length, els.right.textContent.length, 1);
      els.left.style.minWidth = side + "ch";
      els.right.style.minWidth = side + "ch";

      const pct = total > 1 ? Math.round((index / (total - 1)) * 100) : 100;
      els.meta.textContent = `${pct}% · ${title || "Untitled"}`;
    }

    // --- Settings → CSS ---------------------------------------------------

    /** Apply settings to CSS + control values, then persist. */
    function applySettings() {
      document.documentElement.dataset.theme = settings.theme;
      els.word.style.fontFamily = settings.font;
      els.word.style.fontSize = settings.size + "px";
      els.word.style.letterSpacing = settings.tracking + "px";
      els.word.classList.toggle("no-focus", !settings.focusOn);
      els.guides.forEach((g) => (g.style.display = settings.guidesOn ? "block" : "none"));

      // Reflect values into the controls (covers first load + reset).
      els.wpm.value = settings.wpm;
      els.wpmVal.textContent = els.wpmLabel.textContent = settings.wpm;
      els.chunk.value = settings.chunk; els.chunkVal.textContent = settings.chunk;
      els.size.value = settings.size; els.sizeVal.textContent = settings.size + " px";
      els.tracking.value = settings.tracking; els.trackVal.textContent = settings.tracking + " px";
      els.font.value = settings.font; els.theme.value = settings.theme;
      els.focusOn.checked = settings.focusOn; els.guidesOn.checked = settings.guidesOn;
      els.punct.checked = settings.punct; els.long.checked = settings.long;
      els.cplx.checked = settings.cplx; els.para.checked = settings.para;

      RSVP.storage.saveSettings(settings);
    }

    // --- Loading text -----------------------------------------------------

    // The plain prose + title of whatever is currently loaded, kept so we can
    // export it to .rsvp. For an imported .rsvp this is the parsed-out prose.
    let lastText = "";
    let lastTitle = "";

    /**
     * Load from any source, auto-detecting .rsvp: if the raw content has the
     * @rsvp header we parse it (use its @title, drop the directives); otherwise
     * treat it as plain text. `fallbackTitle` is used when the source has no
     * title of its own (a file name, "Clipboard", etc.).
     */
    function loadSource(raw, fallbackTitle) {
      if (RSVP.rsvpFormat.looksLikeRsvp(raw)) {
        const parsed = RSVP.rsvpFormat.parseRsvp(raw);
        loadText(parsed.text, parsed.title || fallbackTitle);
      } else {
        loadText(raw, fallbackTitle);
      }
    }

    function loadText(raw, title) {
      const words = RSVP.text.tokenize(raw);
      if (!words.length) { setStatus("No readable words found"); return; }
      lastText = raw;
      lastTitle = title;
      reader.setWords(words, title);
      els.lib.textContent = title;
      setStatus(`Loaded “${title}” · ${words.length} words`, true);
    }

    /**
     * Save the current text as a downloadable .rsvp file. The app's no-em-dash
     * rule applies to output too, so em dashes are stripped before writing.
     */
    function downloadRsvp() {
      if (!lastText) { setStatus("Load some text first, then export."); return; }

      const clean = lastText.replace(/—/g, " "); // app rule: no em dashes
      const doc = RSVP.rsvpFormat.toRsvp({ title: lastTitle, text: clean });
      const name =
        (lastTitle || "reading").replace(/[^\w.-]+/g, "_").replace(/^_+|_+$/g, "") || "reading";

      const blob = new Blob([doc], { type: "text/plain;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = name + ".rsvp";
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus(`Saved ${name}.rsvp`, true);
    }

    /** Show a short message under the Text controls. `ok` tints it (accent). */
    function setStatus(msg, ok) {
      const el = $("textStatus");
      el.textContent = msg || "";
      el.classList.toggle("ok", !!ok);
    }

    /**
     * Read the OS clipboard and start reading it. Uses the async Clipboard API,
     * which needs a secure context (localhost/https) and permission — so it can
     * fail over file://. On failure we point the user at the Ctrl+V fallback,
     * which works everywhere (see the document "paste" handler in bind()).
     */
    async function readClipboard() {
      try {
        if (!navigator.clipboard || !navigator.clipboard.readText) throw new Error("unsupported");
        const text = await navigator.clipboard.readText();
        if (text && text.trim()) loadSource(text.trim(), "Clipboard");
        else setStatus("Clipboard is empty. Copy some text first.");
      } catch (_) {
        setStatus("Couldn’t read clipboard here. Press Ctrl+V instead.");
        $("pasteArea").focus();
      }
    }

    // --- Wiring -----------------------------------------------------------

    function bind() {
      // Transport
      els.play.addEventListener("click", () => reader.toggle());
      $("backBtn").addEventListener("click", () => reader.jump(-1));
      $("fwdBtn").addEventListener("click", () => reader.jump(1));
      $("restartBtn").addEventListener("click", () => reader.restart());
      els.progress.addEventListener("input", (e) => reader.seek(parseInt(e.target.value, 10)));

      // WPM (live; doesn't need a full re-render)
      els.wpm.addEventListener("input", (e) => {
        settings.wpm = parseInt(e.target.value, 10);
        els.wpmVal.textContent = els.wpmLabel.textContent = settings.wpm;
        RSVP.storage.saveSettings(settings);
      });

      // Numeric sliders that affect the CSS / layout.
      els.size.addEventListener("input", (e) => { settings.size = parseFloat(e.target.value); applySettings(); });
      els.tracking.addEventListener("input", (e) => { settings.tracking = parseFloat(e.target.value); applySettings(); });
      els.chunk.addEventListener("input", (e) => { settings.chunk = parseInt(e.target.value, 10); applySettings(); reader.seek(reader.index); });

      // Selects
      els.font.addEventListener("change", (e) => { settings.font = e.target.value; applySettings(); });
      els.theme.addEventListener("change", (e) => { settings.theme = e.target.value; applySettings(); });

      // Toggles
      const toggle = (el, key) => el.addEventListener("change", (e) => { settings[key] = e.target.checked; applySettings(); });
      toggle(els.focusOn, "focusOn");
      toggle(els.guidesOn, "guidesOn");
      toggle(els.punct, "punct");
      toggle(els.long, "long");
      toggle(els.cplx, "cplx");
      toggle(els.para, "para");

      // Text sources
      $("clipboardBtn").addEventListener("click", readClipboard);
      $("exportBtn").addEventListener("click", downloadRsvp);
      $("loadPasteBtn").addEventListener("click", () => {
        const t = $("pasteArea").value.trim();
        if (t) loadSource(t, "Pasted text");
      });

      // Global Ctrl/Cmd+V: read whatever was just copied, no file needed. Uses
      // the paste event's clipboardData, which (unlike navigator.clipboard)
      // needs no permission and works over file://. Typing into the paste box
      // or any input still pastes normally — we only hijack paste elsewhere.
      document.addEventListener("paste", (e) => {
        const tag = e.target.tagName;
        if (tag === "TEXTAREA" || tag === "INPUT") return;
        const text = (e.clipboardData || window.clipboardData).getData("text");
        if (text && text.trim()) {
          e.preventDefault();
          loadSource(text.trim(), "Clipboard");
        }
      });
      $("sampleBtn").addEventListener("click", () => loadText(RSVP.sample.text, RSVP.sample.title));
      $("aboutLink").addEventListener("click", () =>
        window.open("https://github.com/ionutdecebal/rsvpnano", "_blank"));

      $("fileInput").addEventListener("change", (e) => {
        const f = e.target.files[0];
        if (!f) return;
        const fr = new FileReader();
        fr.onload = () => loadSource(String(fr.result), f.name.replace(/\.[^.]+$/, ""));
        fr.readAsText(f);
      });

      // Keyboard shortcuts (ignored while typing in a field).
      document.addEventListener("keydown", (e) => {
        if (e.target.tagName === "TEXTAREA" || e.target.tagName === "SELECT") return;
        switch (e.key) {
          case " ": e.preventDefault(); reader.toggle(); break;
          case "ArrowLeft": e.preventDefault(); reader.jump(-1); break;
          case "ArrowRight": e.preventDefault(); reader.jump(1); break;
          case "ArrowUp": e.preventDefault(); nudgeWpm(10); break;
          case "ArrowDown": e.preventDefault(); nudgeWpm(-10); break;
          case "r": case "R": reader.restart(); break;
        }
      });
    }

    function nudgeWpm(delta) {
      settings.wpm = Math.max(100, Math.min(1000, settings.wpm + delta));
      els.wpm.value = settings.wpm;
      els.wpmVal.textContent = els.wpmLabel.textContent = settings.wpm;
      RSVP.storage.saveSettings(settings);
    }

    // --- Boot -------------------------------------------------------------
    applySettings();
    bind();

    const saved = RSVP.storage.loadProgress();
    if (saved) {
      reader.restore(saved);
      els.lib.textContent = saved.title || "Resumed text";
    } else {
      loadText(RSVP.sample.text, RSVP.sample.title);
    }
  }
})();

# CLAUDE.md

Guidance for working in this repo with Claude Code. Read this before making changes.

## What this is

A **local, software-only RSVP reader** — a single-page web app that displays text one word at a
time (Rapid Serial Visual Presentation) with an Optimal Recognition Point (ORP) focus letter. It is
an independent reimplementation of the *reading experience* from the
[RSVP Nano](https://github.com/ionutdecebal/rsvpnano) hardware/firmware project. There is **no
hardware, no backend, no build step, and no runtime dependencies.** Open `index.html` and it runs.

See [README.md](README.md) for the user-facing description and feature list.

## Architecture

Plain HTML + CSS + vanilla JS. All JS attaches to one global object, `RSVP`, defined in
`js/namespace.js`. Files are loaded as **classic `<script>` tags in dependency order** by
`index.html`:

```
namespace → storage → text → pacing → reader → rsvp-format → sample → ui → main
```

Layering (lower layers never import upward):

| File | Responsibility | DOM? | Pure? |
| --- | --- | --- | --- |
| `js/namespace.js` | `RSVP` global, `RSVP.defaults` settings, JSDoc typedefs | no | — |
| `js/storage.js` | Save/load settings + reading progress (localStorage) | no¹ | no |
| `js/text.js` | `tokenize()`, `pivotIndex()` (ORP) | no | **yes** ✅ tested |
| `js/pacing.js` | `delayFor(group, settings)` — how long each frame shows | no | **yes** ✅ tested |
| `js/reader.js` | `RSVP.Reader` class — playback engine, emits frames via callbacks | no | no (timers) |
| `js/rsvp-format.js` | `looksLikeRsvp()`, `toRsvp()`, `parseRsvp()` — text ↔ `.rsvp` | no | **yes** ✅ tested |
| `js/sample.js` | The built-in demo passage | no | — |
| `js/ui.js` | The **only** file that touches the DOM: rendering + all event wiring | yes | no |
| `js/main.js` | Boots `RSVP.UI.init()` on DOM ready | yes | — |

¹ uses `localStorage` but no DOM elements.

### Data flow

```
user input ──▶ ui.js (settings object, event handlers)
                  │  reader.setWords / play / pause / jump / seek
                  ▼
              reader.js (holds words + index, runs the timed loop)
                  │  pacing.delayFor(group, settings)  ← timing decision
                  │  onFrame(frame)                    ← "draw this"
                  ▼
              ui.js renderFrame()  ──▶ DOM (split word at ORP pivot, center it)
                  │  onProgress(p)
                  ▼
              storage.saveProgress(p)
```

The engine (`reader.js`) is intentionally **DOM-free**: it never reads or writes elements, it only
calls `onFrame` / `onProgress` callbacks. That keeps rendering swappable and the timing logic
independent of markup.

## Conventions

- **No ES modules.** Use classic scripts attaching to `RSVP`. This is deliberate: ES modules are
  blocked by browser CORS rules over `file://`, which would break double-click-to-run. If you add a
  file, add a `<script>` for it in `index.html` in the right order, and attach its API to `RSVP`.
- **No dependencies, no bundler, no transpile.** Keep it vanilla. If a feature seems to need a
  library, prefer a small inline implementation or discuss first.
- **Pure logic stays pure.** `text.js` and `pacing.js` must not touch the DOM or browser globals so
  they remain unit-testable in Node. They also `module.exports` their API for the tests.
- **All colors come from CSS variables** in `css/styles.css` section 1. Don't hard-code colors
  elsewhere — that's what keeps the three themes consistent.
- **No em dashes shown to the user.** Em dashes (—, U+2014) must never appear in anything the app
  user sees. Reader text has them stripped in `tokenize()` (replaced with a space, which also
  splits the joined words). Keep UI labels, the sample passage, and status strings em-dash-free too
  — use a period, comma, or middot (`·`) instead. (This applies to user-facing strings; code
  comments and these dev docs are exempt.)
- **Settings are one flat object** (`Settings` typedef in `namespace.js`) owned by `ui.js`,
  persisted by `storage.js`. New settings get a default in `RSVP.defaults` so existing users
  upgrade cleanly (storage merges saved values over defaults).
- **JSDoc** every exported function and the shared types. Match the existing comment density.

## Running, previewing, testing

```bash
# Run the app
open index.html                 # or just double-click it
python -m http.server 8000      # alternative: serve, then open localhost:8000

# Run the unit tests (needs Node.js; the app does not)
node tests/run.mjs
```

There is a Claude Code preview config in `.claude/launch.json` (server name `static`) that serves
the folder with Python on port 8000 — use the preview tools against that to screenshot/verify UI
changes.

After any change, sanity-check: load the sample, press Space, confirm the word advances and the red
ORP letter stays centered; toggle a couple of settings; reload and confirm progress resumed.

## Where to make common changes

- **Change reading "feel" / timing** → `js/pacing.js`. All delay multipliers are in the `WEIGHTS`
  table at the top. Add a test in `tests/run.mjs`.
- **Add a setting** → (1) default in `RSVP.defaults` (`namespace.js`) + typedef entry; (2) a control
  in the sidebar in `index.html`; (3) cache the element and wire it in `ui.js` `bind()` and reflect
  it in `applySettings()`; (4) use it where relevant (often `pacing.js` or CSS).
- **Add a theme** → copy a `:root[data-theme="..."]` block in `styles.css` §1 and add an `<option>`
  to the `#theme` select in `index.html`.
- **Add a font** → add it to the Google Fonts `<link>` / `@font-face` (see "Offline fonts" below)
  and an `<option>` to `#font`.
- **Change how a frame looks** → `renderFrame()` in `ui.js` (the only place that draws words).
- **Change tokenizing / ORP** → `js/text.js` (then update its tests). Word-joining
  characters are split by `splitConnectors()`: the `CONNECTOR` set is `/ \ . - –` (en dash, not em
  dash — em dashes are stripped first; see the em-dash rule above). A run is split only when it's
  *interior* (chars on both sides) and at least one neighbor is a letter, so decimals/ranges/dates
  and trailing periods stay intact. To add a joiner (e.g. `|`), add it to `CONNECTOR`; to stop
  splitting one, remove it. The connector stays on the left piece on purpose (keeps the visual cue
  and lets pacing's punctuation/dash delays still fire).
- **Change the `.rsvp` format (import or export)** → `js/rsvp-format.js` (`toRsvp` / `parseRsvp` /
  `looksLikeRsvp`), then update its tests. The format is documented at the top of that file.
- **Add another import format (EPUB, PDF, …)** → add a parser module and branch in `loadSource()`
  (ui.js) by file extension or content sniff, the way `looksLikeRsvp` is used. Note EPUB/PDF need a
  parser library, which breaks the zero-dependency rule — load it from a CDN behind that branch.
- **Text input sources** live together in `ui.js` `bind()` ("Text sources"): the file input, the
  paste box, the **📋 Read clipboard** button (`readClipboard()`), the global `Ctrl/Cmd+V` paste
  handler, and the **💾 Save as .rsvp** export (`downloadRsvp()`). The loaders funnel into
  `loadSource(raw, fallbackTitle)` → which auto-detects `.rsvp` → `loadText()`, which tokenizes,
  starts the reader, remembers the text for export (`lastText`/`lastTitle`), and reports via
  `setStatus()`. Add new sources the same way.

## Gotchas

- **Load order matters.** A file can only use `RSVP.x` if `x`'s script tag comes earlier in
  `index.html`. `main.js` is always last.
- **`file://` constraints.** Keep using classic scripts and relative paths. Don't introduce
  `fetch()` of local files or `type="module"` — both fail over `file://`.
- **Timers, not rAF.** Playback uses `setTimeout` so per-word delays can vary (that's the whole
  point of pacing). Don't convert it to a fixed-interval loop.
- **Pivot centering** relies on equal `min-width` (in `ch`) on the `.left` / `.right` spans, set in
  `renderFrame()`. If you change the word markup, preserve that.
- **Clipboard has two paths on purpose.** `navigator.clipboard.readText()` (the button) needs a
  secure context (localhost/https) and permission, so it's unavailable over `file://`. The global
  `Ctrl/Cmd+V` handler reads `clipboardData` from the paste event instead — no permission, works
  over `file://`. Keep both; the button degrades to pointing users at `Ctrl+V`. The paste handler
  must ignore events whose target is an `<input>`/`<textarea>` so normal pasting still works there.

## Offline fonts

Atkinson Hyperlegible / Lora / Inter load from Google Fonts and OpenDyslexic from jsDelivr; all are
cached after first load. To make the app **fully offline from first run**, download the `.woff2` /
`.woff` files into `css/fonts/`, replace the `<link>` in `index.html` and the `@font-face` in
`styles.css` with local `@font-face` rules pointing at them. The families are SIL OFL licensed and
redistributable.

## Ideas / good first enhancements

- EPUB/PDF import → `.rsvp` (text `.rsvp` import/export already exists in `js/rsvp-format.js`).
- A small library/recents list (filenames + positions) instead of a single resumed text.
- Rewind-on-resume (back up a few words when you return) and a "context line" of surrounding text.
- Per-word progress as time remaining at the current WPM.
- Bionic-reading style bolding as an alternative to the ORP highlight.
- Bundle fonts locally (see above) and add a service worker for true offline/installable PWA.

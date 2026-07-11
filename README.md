# Local RSVP Reader

A locally-run, software-only version of the [RSVP Nano](https://github.com/ionutdecebal/rsvpnano)
reading experience. The original project is firmware for an ESP32 hardware device; this recreates
its core feature — **Rapid Serial Visual Presentation** (showing text one word at a time at a fixed
focus point) — as a small web app you run on your own computer. No hardware, no build step, no
internet required (after the first load, fonts are cached).

---

## Run it

**Easiest — just open the file:**

- Double-click `index.html`. It opens in your default browser and works straight from disk.

**Or serve it** (recommended; some browsers restrict a few features over `file://`):

```bash
python -m http.server 8000
# then open http://localhost:8000
```

There's nothing to install — it's plain HTML, CSS, and JavaScript.

---

## Features

Mirrors the settings the real device exposes:

| Area | What you can tune |
| --- | --- |
| **Input** | Clipboard (one click or `Ctrl+V`), file (`.txt`/`.md`/`.rsvp`), or paste box |
| **Speed** | 100–1000 words per minute |
| **Focus highlight (ORP)** | Red letter at the Optimal Recognition Point, pinned to screen center |
| **Pacing delays** | Extra pause on punctuation, long words, complexity (numbers/length), and paragraph breaks — each toggleable |
| **Typography** | Lora, Inter, **Atkinson Hyperlegible**, **OpenDyslexic**, Monospace; font size; letter spacing |
| **Themes** | Dark, light, sepia |
| **Chunking** | Show 1–4 words at a time |

Your current text, position, and settings are saved in the browser automatically, so closing and
reopening resumes exactly where you left off.

---

## Load text

- **📋 Read clipboard** — the fastest path: copy text anywhere (a web page, a doc), come back, and
  click the button. Nothing to save or point at. *(Or just press `Ctrl+V` anywhere in the app — see
  below.)*
- **Load a file** — opens a `.txt`, `.md`, or `.rsvp` file.
- **Paste text** — drop a chapter or article into the box and click *Load text*.
- **Load sample** — a short demo passage.
- **💾 Save current text as .rsvp** — convert whatever you've loaded into a proper `.rsvp` file and
  download it (see "Converting to / from `.rsvp`" below).

### Reading the clipboard

Two ways, so one always works:

| Method | Works over… | Notes |
| --- | --- | --- |
| **`Ctrl+V`** anywhere (not in a text box) | `file://` **and** `localhost`/https | Recommended. Uses the paste event — no permission prompt. |
| **📋 Read clipboard** button | `localhost`/https | Uses the Clipboard API; the browser may ask permission the first time. Over `file://` it falls back to telling you to press `Ctrl+V`. |

So if you double-click `index.html` (a `file://` page), use **`Ctrl+V`**. If you serve it on
`localhost`, the button works too.

### Converting to / from `.rsvp`

`.rsvp` is the format the RSVP Nano device uses — plain text with a small header (`@title`, `@para`,
etc.). This app handles both directions, fully offline, no extra tools:

- **Import:** open or paste a `.rsvp` file and it reads correctly — the `@` directives are hidden,
  `@title` becomes the title, and `@para` becomes paragraph breaks.
- **Export:** click **💾 Save current text as .rsvp** to turn any loaded text (clipboard, paste, or
  a `.txt`) into a `.rsvp` file with the title and paragraphs filled in. Useful for building a
  library or copying onto an actual device.

> Only text-based conversion is built in (so the app stays dependency-free). For **EPUB/PDF →
> .rsvp**, use the original project's converter CLI (`web/converter_cli.cjs`, needs Node.js) — see
> [CLAUDE.md](CLAUDE.md#ideas--good-first-enhancements).

---

## Keyboard shortcuts

| Key | Action |
| --- | --- |
| `Space` | Play / pause |
| `←` / `→` | Step back / forward one word |
| `↑` / `↓` | Speed up / slow down (±10 WPM) |
| `R` | Restart from the beginning |
| `Ctrl+V` | Read whatever text is on the clipboard |

---

## Project layout

```
rsvp/
├── index.html          # markup + script/style includes
├── css/
│   └── styles.css      # all styling + theme tokens
├── js/                 # classic scripts, loaded in dependency order
│   ├── namespace.js    # RSVP global, default settings, JSDoc type defs
│   ├── storage.js      # localStorage persistence
│   ├── text.js         # tokenizing + ORP pivot  (pure, tested)
│   ├── pacing.js       # per-word delay model    (pure, tested)
│   ├── reader.js       # playback engine (DOM-free)
│   ├── rsvp-format.js  # text ↔ .rsvp conversion      (pure, tested)
│   ├── sample.js       # built-in demo passage
│   ├── ui.js           # DOM wiring + rendering
│   └── main.js         # boots the UI
├── tests/
│   └── run.mjs         # zero-dependency unit tests for the pure modules
├── README.md           # you are here
└── CLAUDE.md           # architecture + how to extend (read this to iterate)
```

---

## Tests

The pure logic (tokenizing, ORP, pacing) has unit tests. They need [Node.js](https://nodejs.org)
(only for tests — the app itself does not):

```bash
node tests/run.mjs
```

---

## Credit & license

Inspired by **RSVP Nano** by [@ionutdecebal](https://github.com/ionutdecebal/rsvpnano) (MIT). This is
an independent, software-only reimplementation of the reading experience. Released under the
[MIT License](LICENSE). Bundled font families (Atkinson Hyperlegible, OpenDyslexic) are under the
SIL Open Font License.

<p align="center">
  <picture>
    <source media="(prefers-color-scheme: light)" srcset="assets/logo-light.jpg" />
    <img src="assets/logo.jpg" alt="LibreNotes for Obsidian" width="160" style="border-radius: 24px;" />
  </picture>
</p>

# LibreNotes for Obsidian

<a href="https://obsidian.md/plugins?id=librenotes"><img src="assets/badge_obsidian.svg" alt="Add to Obsidian" height="44" /></a>

[![License: GPL-3.0-or-later](https://img.shields.io/badge/License-GPL--3.0--or--later-blue.svg)](LICENSE)

**A libre, local-first handwritten notebook for Obsidian.**

A free/libre, cross-platform Obsidian plugin inspired by Noteshelf, Notability, and OneNote that stores everything as open, documented files directly inside your vault. No mandatory account. No proprietary cloud. No telemetry. No silent network requests.

- **Canonical Repository:** [https://codefloe.com/BarisBayraktar/librenotes-obsidian](https://codefloe.com/BarisBayraktar/librenotes-obsidian)
- **GitHub Mirror & Releases:** [https://github.com/BarisBayraktar/librenotes-obsidian](https://github.com/BarisBayraktar/librenotes-obsidian)
- **Plugin ID:** `librenotes`
- **Platforms:** Desktop & Mobile/Tablet

---

## Installation

### From Community Plugins (recommended)

<a href="https://obsidian.md/plugins?id=librenotes"><img src="assets/badge_obsidian.svg" alt="Add to Obsidian" height="44" /></a>

Click the button above, or open **Settings → Community plugins → Browse**, search for **LibreNotes**, then select **Install** and **Enable**.

### Manual installation

1. Download `main.js`, `manifest.json`, and `styles.css` from the latest release on [GitHub Releases](https://github.com/BarisBayraktar/librenotes-obsidian/releases) or [CodeFloe Releases](https://codefloe.com/BarisBayraktar/librenotes-obsidian/releases) (or build from source with `npm run build`).
2. Create `<YourVault>/.obsidian/plugins/librenotes/` inside your vault.
3. Copy those three files into that directory.
4. Reload Obsidian.
5. Enable **LibreNotes** under **Settings → Community plugins**.

---

## Network usage

LibreNotes makes no network requests by default and contains no telemetry.

One optional feature can communicate with a service running on your own device:

- **Offline speech-to-text:** connects to a local `whisper.cpp` or `faster-whisper` server.

It is disabled by default and requires explicit user action. See [PRIVACY.md](PRIVACY.md) for details.

---

## Features

### Notebook Library & Galaxy of Covers
- **Noteshelf-inspired bookshelf & list view** with nested folders/subfolders, Favorites, Recents, Tags, and Recoverable Trash.
- **Astro & Cosmos Cover Pack** (15 original procedural vector covers including *Carina Nebula*, *Star Chart & Orion*, *Event Horizon*, *Ringed Saturn*, *Total Solar Eclipse*, *Milky Way*, *Hubble Ultra Deep Field*, *Cosmic Pillars Nebula*, *Astrophysics Chalkboard*, and *Active Galactic Nucleus*).
- **STEM & Programming Cover Packs** (29 original vector covers across **Programming**, **Math**, **Physics**, **Chemistry**, and **Biology**: *GNU/Linux Libre*, *Linux Terminal*, *Git Branch Graph*, *PCB Circuit Board*, *Schrödinger's Cat*, *Feynman Diagram*, *Einstein & Relativity*, *Maxwell's Equations*, *Quantum Mechanics*, *Calculus*, *Golden Ratio*, *Euler's Identity*, *Organic Benzene*, *Periodic Table*, *DNA Double Helix*, *Neuroscience*, and more).
- **Composition, Band, Horizon, Grids, Gradients, Classic Leather, and Custom Covers** (pick custom cover + spine colors or upload any custom cover image stored locally in your vault).

### Stylus, Samsung S Pen, Wacom Pen & Multi-Layered Palm Rejection
- **4-Layer Palm Rejection:**
  1. Active pen & EMR hover lock (touch rejected immediately when S Pen or Wacom nib hovers above the screen).
  2. Configurable post-pen cooldown window (blocks resting wrist glitches right after lifting the pen).
  3. Touch contact radius filter (rejects large palm/heel blobs).
  4. Pen-only ink mode (finger touches route smoothly to pan, pinch-to-zoom, 2-finger tap undo, and 3-finger tap redo).
- **Samsung S Pen:** High-Hz `getCoalescedEvents()` sampling, hover cursor ring, pressure + tilt, and side barrel button hold/toggle for Eraser or Lasso.
  - **Hold-to-erase (Android):** hold the side button and move over ink — the hover ring turns red while the eraser is active. It works both when you press the button while the nib is on the glass and when you press it first and then touch down.
  - **Known limitation — short delay when the nib touches with the button held:** while hovering, the eraser responds immediately, but when the nib touches the glass with the side button held, erasing starts after roughly a second. Android's WebView turns the S Pen button into a long-press "right click" and sends Obsidian no pen events until it has fired; native apps (e.g. Samsung Notes, Noteshelf) are not affected, and an Obsidian plugin cannot bypass it. A quick swipe across a word still clears it, since erasing resumes along the path once events arrive.
- **Wacom Pen (Intuos / Cintiq / One / EMR / AES):** Automatic **flipped tail eraser** (`button === 5` / `buttons & 32`), configurable primary & secondary barrel buttons, tilt + barrel twist calligraphy awareness, and live hover ring.

### Pens, Brushes, Highlighters & OneNote Special Effect Inks
- **Pens & Brushes:** Fountain (calligraphy nib + tilt anisotropy), Ballpoint, Felt/Marker, Expressive Brush, and 2B Graphite Pencil (deterministic paper-grain stippling + tilt shading).
- **OneNote Effect Inks:** **Rainbow**, **Galaxy**, **Lava**, **Ocean**, **Metallic Gold**, **Metallic Silver**, and **Metallic Bronze** with multi-stop gradients and shimmer sparkles (rendered on canvas and exported to vector SVG!).
- **Highlighters:** Chisel-tip, Round-tip, and Straight-Line auto-snap highlighters rendered on a dedicated under-ink layer with `multiply` blending so dark ink and PDF text remain crisp.
- **Floating Left Favorite Pens Dock:** Quick-access circular nib slots with `+` to save custom presets, plus arbitrary hex color picker and favorite palettes.

### Tools, Canvas Modes & Study / STEM Workflow
- **Erasers:** Precision vector segment-splitting eraser (splits strokes cleanly without raster masks), Whole-Stroke eraser, and Highlighter-Only eraser.
- **Lasso:** Freeform & rectangular selection with Move, Resize, Rotate, Recolor, Stroke Width adjust, Group/Ungroup, Duplicate, Clipboard Copy/Paste, Delete, and **One-Click Convert → Markdown / LaTeX / `[[Wikilink]]` / `#Tag` / Heading**.
- **Geometry & Layout:** Hold-to-snap automatic shape recognition (line, arrow, circle, ellipse, rectangle, triangle, polygon), interactive rotatable **Straight-Edge Ruler** with 15° snap, **Laser Pointer**, and **Add Vertical Space** tool.
- **OneNote-style typing:** with the Text tool, tap anywhere and type straight onto the paper in a frameless container. It grows with your text and wraps only at the page edge; you move it by its thin top bar and set its width by its edge. Tapping elsewhere finishes it, and empty containers disappear. **Markdown works in text boxes:** pasted Markdown (headings, **bold**, *italic*, ~~strike~~, ==highlight==, `code`, lists, tasks, quotes, code blocks, links and Obsidian `> [!note]` callouts) becomes formatted text. Shortcuts apply as you type (`# `, `- `, `1. `, `[ ] `, `> `, `**bold**`, `*italic*`…), and the notebook's Markdown note gets the boxes back as Markdown.
- **Elements:** Rich Text boxes, Sticky Notes, **Torn Washi / Study Revision Tape** (tap to hide/reveal answers), **Astro & Torn-Paper Vector Stickers**, Images, Diagram Connectors, and clickable **Obsidian `[[Wikilinks]]`** placed right on handwritten pages.
- **Page Modes & Templates:** Fixed paginated pages (A4, Letter, Legal, A5, B5, 16:9, custom), Vertical Continuous Scroll, and OneNote-style Infinite Canvas. 16 crisp vector templates including Cornell, 5mm/10mm/Engineering Grid, Dot Grid, Isometric, **Polar / Astronomy Sky Chart**, **Semi-Log Graph**, Music Staff, Weekly/Daily Planners, plus custom paper tints (including Cosmic Latte `#FFF8E7`).

### Courses & Lectures (0.2)
- **Lecture is its own type, not a notebook template.** New → Lecture asks for the course (existing courses are offered), the lecture number (the next one is filled in, with the previous lecture shown), date and topic, then how you will use it:
  - **Live lecture:** write while listening. Optionally starts recording when it opens; strokes are timestamped to the recording.
  - **Slides + notes:** annotate a PDF/.odp handout directly, put **side notes** next to each slide (slide on the left, paper on the right), or **interleave** a notes page after every slide.
  - **Study lecture:** review a recording (copied into the lecture). Notes written while it plays are tied to that moment.
  - **Instructor:** opens straight into Instructor mode on a 16:9 board (or your slides), with laser, spotlight, timer, **step-by-step reveal** of prepared derivations (Space shows the next step) and **private presenter notes** per page that never appear on the board, in exports or in recordings. Its one-tap **Record** button makes a **lossless recording**: the board as vector ink replayed stroke by stroke (pages turn where you turned them, sharp at any zoom), and your voice as uncompressed 24-bit WAV with no noise suppression or auto gain. The Recording Studio offers the same as *Lossless (Ink Replay + WAV)*. On desktop, the **audience window** button opens a second window for the projector. It shows only the board, following your page, live ink, laser, spotlight and reveal, while your tools and notes stay on your screen.
- **Course identity:** every lecture of a course shares one colour and lives in `Courses/<course>/`. There is no per-lecture cover designer.
- **Lecture page:** an optional "Lecture" paper with a header, notes area, **Key ideas | Questions** boxes and a summary. Handwriting recognised in those boxes lands under the matching headings in the lecture's Markdown note.
- **Quick markers:** large ★ Important, ? Question, ! Exam, ✓ Understand, ↺ Review and Example buttons in the lecture bar mark the current moment of the recording and page without interrupting your writing. They appear on the audio timeline (tap one to hear that moment), next to the recording's progress bar.
- **Lecture overview:** opening a lecture shows its recording length, pages, open questions, exam and review markers, with notes you can type on each marker and tick off. It also has **← previous / next →** lecture navigation. When a recording stops, an after-class summary offers **Review now**, which adds a review page built from your own markers (no AI).
- **Obsidian:** each lecture's Markdown note gets `type: lecture`, `course`, `lecture`, `date` and `topic` frontmatter, plus Key ideas / Questions / Exam / To review sections with timestamps and page links. The command *Show lecture markers across a course* lists, for example, everything marked Exam in PHY 310.

### Synchronized Audio, Offline Handwriting & STEM Math Recognition
- **Notability-Style Synchronized Audio:** Records offline Opus/WebM audio into `<Notebook>/audio/`, links every stroke point to exact audio millisecond timestamps, lets you **tap any handwriting to seek**, and dims/highlights strokes live during playback. Ink written while a recording plays is linked to the playback position too.
- **Optional Offline Speech-to-Text:** Strictly disabled by default; connects only to a local `127.0.0.1` `whisper.cpp` / `faster-whisper` server when explicitly enabled.
- **100% Offline Handwriting Recognition & Personal Training:** Multi-stroke `$P` point-cloud recognizer with line/word segmentation and an interactive **Handwriting Trainer** that learns your personal handwriting locally.
- **2D Spatial Math → LaTeX:** Parses handwritten fractions (`\frac{...}{...}`), superscripts (`x^{2}`), subscripts (`M_{0}`), square roots (`\sqrt{...}`), integrals, summations, and Greek letters offline.

### Deep Obsidian Integration, PDF & Open Storage
- **Companion `<Notebook>.note.md`:** Automatically keeps frontmatter, tags, bookmarks, `[[wikilinks]]`, LaTeX equations, audio links, and recognized handwriting indexed for Obsidian Search, Backlinks, and Graph View, so handwritten text is searchable while the original vector ink stays untouched.
- **Page-Level Obsidian Deep Links & Backlinks:** Every handwritten page has a stable ID-backed Obsidian block target. Copy a native `[[wikilink]]` to any page from the canvas or page sidebar; Backlinks, Outgoing Links, Graph View, and Search understand it, and clicking the link jumps directly into that exact LibreNotes ink page even if pages were reordered.
- **Markdown Embeds:** Embed any handwritten page inside regular Markdown notes using a `librenotes` code block:
  ````markdown
  ```librenotes
  notebook: Notebooks/Astrophysics
  page: 1
  ```
  ````
- **PDF Import, Interactive Navigation Macros, Annotation & Vector Export:** Import multi-page PDFs losslessly (batched for rapid 800+ page coursepacks & hyperlinked planners), automatically recognizing embedded **PDF navigation macros, divider tabs, TOC links, interactive button widgets, named destinations, `/Named` actions (`NextPage`/`PrevPage`/`FirstPage`/`LastPage`/`GoBack`/`GoForward`), `/URI` links, and hierarchical `/Outlines`**. Tap PDF tabs/links directly with a finger while S Pen Palm Rejection is ON, click in Pan mode, or `Ctrl+Click` from any tool — with Jump Back/Forward history (`Alt+←`/`Alt+→`), Quick Page Jump, and Outline & Links sidebar! Annotate with ink/highlighter/underline/strikeout/bookmarks/page rotation & reordering, and export back to **multi-page vector PDFs preserving interactive links plus an invisible searchable text layer**, standalone **SVG**, **PNG**, **Markdown + SVGs**, or portable **`.librenote`** ZIP archives.
- **Migration & Import (0.2):** PDF, `.librenote`, Xournal++ (`.xopp`, editable vector strokes), Noteshelf (`.noteshelf`), Goodnotes (`.goodnotes`), Notability (`.note`), Samsung Notes portable archives, OneNote sections (`.one`, editable ink and text), images, and Markdown. Proprietary formats are imported locally with an explicit preservation report; embedded PDFs/images are flattened rather than falsely presented as editable ink. See [Importing](#importing) for step-by-step instructions per app.
- **Crash Safety & Recovery:** Write-ahead `.recovery/` journal, `.ink` checksums, v0→v1 schema migration, malformed-JSON stroke salvage, per-page `.history/` snapshots, and recoverable `.trash/`.

## Importing

Moving from another app, or bringing in coursepacks and documents? LibreNotes reads them **locally**: nothing is uploaded for conversion, and there is no account or converter service.

### How to import

1. Open the **Library** and press **Import** (or run the command *Import PDF, Noteshelf, Goodnotes, Notability, or archive*).
2. **Drop files** onto the dialog, or press **Choose files**. You can pick several files at once, or a `.zip` that contains them.
3. Pick where the new notebooks go under **Save to** (your Notebooks folder or any subfolder), then let it run. Each file becomes its own notebook.
4. When it finishes, a summary lists every file with how much stayed **editable** (strokes you can erase, recolour and lasso) and how much was **flattened** (kept as a picture or PDF page you can write over).

**Other ways in**
- **Into an open notebook:** the **+** menu in the canvas adds a PDF or a picture as new pages of the notebook you are working in.
- **As a lecture:** *New → Lecture → Slides + notes* imports slides or a handout (PDF, `.odp`, `.odt`, `.docx`, Markdown, LaTeX or a picture) and lays them out for annotating, with notes beside each slide or a notes page after each one.
- **The dialog's own guide:** **How do I export?** in the import dialog shows the export steps below for each app.

### Test status

Each format below has one of three statuses:

- **Tested on real notebooks:** imported from real notebooks made in that app, and covered by automated tests.
- **Automated tests:** covered by the test suite with sample files, but not yet tried on real notebooks. Check the result after importing.
- **Not tested yet:** supported by the importer, but neither tried on real notebooks nor covered by tests. Expect surprises, and please report what you find.

### Getting your notes out of other apps

| App | Status | What to export | How | What you get in LibreNotes |
| --- | --- | --- | --- | --- |
| **Noteshelf 3** | Tested on real notebooks | `.noteshelf` | Share → Export → Noteshelf | Every page in order, with **editable handwriting and shapes**, text boxes, pictures and stickers. PDF tabs and links keep working. |
| **OneNote** | Tested on real notebooks | Sections as `.one`, downloaded from the web | OneNote for the web / OneDrive: download each section | Every page in order, with **editable handwriting**, typed text as **editable text boxes** (bold, italic, colours, highlights, lists, headings), pictures, and attached files (such as PDF printouts) saved and linked on the page. |
| **Xournal++** | Automated tests | `.xopp` | Open the file directly | **Editable strokes** with colours, widths and highlighters, plus page sizes and lined/graph/dotted backgrounds. |
| **LibreNotes** | Automated tests | `.librenote` | Export → `.librenote` in another LibreNotes | **Everything, losslessly**: pages, ink, text, audio and attachments. |
| **Samsung Notes** | Automated tests (PDF import) | PDF | Share the note as PDF | Pages as backgrounds you can write on (the handwriting is flattened). |
| **Goodnotes** | Not tested yet | `.goodnotes` or PDF | Share → Export All → Goodnotes or PDF | PDF pages, pictures and audio. The handwriting is **not editable**; export as PDF to keep it (flattened). |
| **Notability** | Not tested yet | `.note` or PDF | Share → Other Apps → Format: Note or PDF | PDF pages, pictures and **audio recordings**. The handwriting is **not editable**; export as PDF to keep it (flattened). |

### Documents, PDFs and pictures

| File | Status | What you get |
| --- | --- | --- |
| **PDF** (even 800+ pages) | Automated tests | Each page becomes a page you can write on. Outlines, table-of-contents links, tabs and buttons keep working. What is already printed on the pages stays as it is (not editable). |
| **LibreOffice** text (`.odt`) and spreadsheets (`.ods`) | Automated tests | Editable text and tables, laid out on pages; each sheet becomes a table. |
| **LibreOffice** slides (`.odp`) | Automated tests | One page per slide, with text boxes, pictures and shapes in place. |
| **LibreOffice** drawings (`.odg`) | Not tested yet | One page per drawing page, with text boxes, pictures and shapes in place. |
| **Word** (`.docx`) | Automated tests | Editable headings, lists, formatting and pictures, with page breaks kept. |
| **EPUB** books | Automated tests | Each chapter on its own pages, in reading order. |
| **Markdown** (`.md`) and **LaTeX** (`.tex`) | Automated tests | Editable formatted text, tables and equations, laid out on pages. |
| **Pictures** (`.png`, `.jpg`, `.webp`, `.svg`) | Not tested yet | A page with the picture on it, ready to annotate. |

### Not supported yet

- **OneNote sections saved by the desktop app** (OneNote for Windows or Mac): they are `.one` files too, but use a different internal format that LibreNotes cannot read yet, and the import stops with a message saying so. Open the notebook in OneNote for the web (it syncs through OneDrive) and download the section there, or export it as PDF.
- **OneNote notebook packages** (`.onepkg`): import the notebook's sections one at a time instead.
- **Samsung Notes** native files (`.sdoc`, `.sdocx`, `.snb`): share the note as PDF instead.
- **Goodnotes and Notability handwriting** as editable strokes: their pages, pictures and audio come in, but the ink is flattened.
- **Xournal++ text, LaTeX and pictures**: listed in the import summary, not converted yet.
- **PowerPoint and Keynote**: save as PDF or `.odp` first.

### Tips

- **Check after importing,** especially for formats marked *Automated tests* or *Not tested yet* above, and report anything that is missing.
- **Several files at once:** select them together, or zip them and import the `.zip`.
- **Imported documents are tagged** (`imported` plus `word`, `libreoffice`, `markdown`, `latex` or `epub`), so you can find them with the Library's tag filter.
- **Your original files are never changed.** PDFs and attachments are copied into the notebook's `attachments/` folder.

## Open Vault File Layout

Sync is intentionally **not** the plugin's job — everything is ordinary files inside your vault, so Obsidian Sync, Syncthing, Git, WebDAV, VaultSync, or Nextcloud work out of the box:

```text
Obsidian Vault/
└── Notebooks/
    └── Astrophysics/
        ├── Astrophysics.note.md   # Obsidian-native Markdown index, frontmatter, tags & [[wikilinks]]
        ├── notebook.json          # Open JSON metadata (cover, page order, audio, tags)
        ├── pages/
        │   ├── 001.ink            # Versioned, checksummed open JSON v1 vector strokes & elements
        │   └── 002.ink
        ├── index/
        │   └── handwriting.json   # Offline handwriting & LaTeX search index
        ├── audio/
        │   └── lecture-001.webm   # Synchronized lecture audio recordings
        ├── attachments/           # Embedded images, imported PDFs, custom cover images
        ├── templates/             # Custom templates
        └── .history/              # Per-page version history snapshots
```

See [FORMAT.md](FORMAT.md), [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md), and [ARCHITECTURE.md](ARCHITECTURE.md) for full technical specifications.

---

## Build, Test & Verify

Requires Node.js 20+ and npm.

```bash
npm install
npm run verify
```

`npm run verify` runs:
1. `npm run typecheck` — Strict TypeScript check (`tsc -noEmit`)
2. `npm run test` — Full Vitest test suite (ink physics, S Pen/Wacom/palm rejection, precision eraser, shapes, ruler, lasso, crash recovery, schema migration, malformed-JSON salvage, audio sync, offline handwriting & math→LaTeX, search, PDF/SVG/archive import & export, and 12,000-stroke spatial culling benchmark)
3. `npm run audit:privacy` — Static verification of zero telemetry, zero silent network calls, and safe DOM APIs
4. `npm run audit:licenses` — Verifies every dependency is GPL-3.0-or-later compatible
5. `npm run build` — Produces production minified `main.js`

---

## AI Disclosure

This project started from genuine problems I personally encountered and wanted to solve and share with others. I am an astrophysics student with no prior Obsidian plugin development experience, so LibreNotes for Obsidian was developed with substantial AI assistance under my direction, testing, review, and iteration.

For transparency, I host my AI-assisted software projects on CodeFloe, with a GitHub mirror where applicable, rather than on Codeberg. I reserve my Codeberg account for research and software that is non-AI-assisted or only lightly AI-assisted.

LibreNotes for Obsidian remains free/libre software: its source code is public, its use of AI assistance is openly disclosed, and **community review and contributions are welcome.**

---

## Logo

| Dark | Light | App icon | Pen |
| :---: | :---: | :---: | :---: |
| <img src="assets/logo.jpg" alt="LibreNotes logo on dark" width="140" /> | <img src="assets/logo-light.jpg" alt="LibreNotes logo on light" width="140" /> | <img src="assets/logo-app-icon.jpg" alt="LibreNotes app icon" width="140" /> | <img src="assets/logo-pen.jpg" alt="LibreNotes logo with slanted pen" width="140" /> |
| [`logo.jpg`](assets/logo.jpg) | [`logo-light.jpg`](assets/logo-light.jpg) | [`logo-app-icon.jpg`](assets/logo-app-icon.jpg) | [`logo-pen.jpg`](assets/logo-pen.jpg) |

---

## Standalone Linux app (this fork)

This fork (`mohamednaeem92-max/librenotes-obsidian`, branch `standalone-linux`)
adds experimental **standalone builds** — a Linux Electron app under
[`app/linux/`](app/linux/README.md) and an Android (Capacitor) APK under
[`app/android/`](app/android/README.md) — that run LibreNotes notebooks
**without Obsidian**, reusing the plugin's core engines and open file format
unchanged: notebooks created in any of the three apps open in the others.
They build to AppImage + .deb (Linux) and a signed sideload APK (Android,
e.g. Galaxy Note 9 / tablets) via GitHub Actions (`standalone-v*` /
`android-v*` tags publish releases). See the app READMEs for build
instructions, feature status (MVP), and deferred items. The Obsidian plugin
above remains the canonical upstream project.

---

## License

GNU General Public License v3.0 or later (`GPL-3.0-or-later`). See [LICENSE](LICENSE).

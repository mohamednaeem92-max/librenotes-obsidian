# LibreNotes Standalone — Linux app

A standalone Linux desktop build of LibreNotes that runs **without Obsidian**.
It lives in this fork (`standalone-linux` branch) under `app/linux/` and reuses
the upstream core code **unchanged**: `NotebookStore` (the open on-disk
format), `PageRenderer`/`BrushEngine` (drawing), `StrokeEngine` (pen capture),
`EraserEngine` (vector erasing), and `PdfImporter` (PDF notebooks).

> Upstream project: <https://github.com/BarisBayraktar/librenotes-obsidian>
> · GPL-3.0-or-later · Copyright © 2026 Barış Bayraktar & LibreNotes Contributors.
> This standalone shell is a downstream fork addition, not an official release
> and not affiliated with or endorsed by Obsidian.

## Status: MVP (v0.1.0)

Working: notebook library (searchable), create notebook (template/size/
orientation), paginated canvas with pen (7 brushes, pressure-aware via
PointerEvents incl. Wacom/pen tilt), precision + stroke erasing, pan/zoom
(wheel, Ctrl+wheel, pinch), undo/redo, autosave with crash-recovery journal
(upstream), add/delete (trash) pages, PDF import with rendered page
backgrounds (bundled local PDF.js — works offline), PNG page export,
plugin-created elements (text boxes, images, stickers) render and are
preserved verbatim on save.

Deferred (upstream features not yet in the standalone UI): audio
record/playback sync, lectures/instructor mode & audience window, editing
text/shape/sticker elements (they render read-only), lasso/ruler/shapes,
handwriting-recognition trainer UI, speech-to-text. Android is a later phase
(see below).

## Data folder & Obsidian interop

Notebooks are stored in exactly the plugin's open format (`FORMAT.md`):
`<dataRoot>/Notebooks/<Title>/notebook.json`, `pages/*.ink`, plus the
`<Title>.note.md` companion — no conversion, no lock-in.

- Default data root: `~/LibreNotes` (changeable via **File → Change Data
  Folder…**; the choice persists in the app's user config).
- Point the data root at an existing **Obsidian vault root** and its
  `Notebooks/` folder is used directly. Conversely, copy/sync a standalone
  data root's `Notebooks/` into a vault and open it with the LibreNotes
  plugin. Sync between devices with Syncthing/Git/Obsidian Sync as usual —
  sync remains your choice, the app itself makes no network requests.

## Build & run from source

Requires Node.js 20+ (22 recommended). Linux x64 packaging.

```sh
# 1) Root deps (the standalone typecheck resolves the `obsidian` types
#    from the root install; the plugin build itself is unaffected)
npm ci
npm run verify          # upstream plugin: typecheck + tests + audits + build

# 2) Standalone app
cd app/linux
npm ci
npm run typecheck
npm start               # builds main/preload/renderer, then launches Electron

# 3) Distributable packages
npm run dist            # release/*.AppImage and release/*.deb
```

## CI & releases (this fork)

`.github/workflows/standalone-linux.yml`:

- Pushes to `standalone-linux` touching `app/linux/**`, manual runs: run the
  full plugin verification (`npm run verify` at the root), then typecheck +
  build + package the app and upload the artifacts to the workflow run.
- Tagging `standalone-vX.Y.Z` additionally creates a Forgejo/GitHub Release
  on this fork with the AppImage and .deb attached.

Builds are unsigned (personal/sideload use). The AppImage runs on any modern
64-bit Linux distribution (`chmod +x` then run); the .deb targets
Debian/Ubuntu-family systems.

## Architecture

```
app/linux/
├── electron/
│   ├── main.ts       Electron main: window, menu, dialogs, IPC handlers
│   ├── preload.ts    contextBridge (LibrenotesBridge) — renderer is sandboxed
│   ├── api.ts        Shared bridge types (main/preload/renderer)
│   └── nodeFs.ts     NodeFileSystemAdapter: real-folder FileSystemAdapter,
│                     path-confined to the data root (used + tested directly)
├── src/renderer/
│   ├── main.ts       Thin UI controller over the upstream core engines
│   ├── ipcFsAdapter.ts  Renderer FileSystemAdapter over IPC
│   ├── pdfSetup.ts   Bundles pdfjs-dist + worker, publishes window.pdfjsLib
│   ├── obsidian-shim.ts Minimal `obsidian` shim (PdfImporter only needs loadPdfJs)
│   └── styles.css
├── index.html        CSP-locked entry page
├── vite.config.ts    Aliases `obsidian` -> the shim for the reused core
└── build/icon.png    App icon (from upstream assets/logo-app-icon.jpg)
```

Security posture: `contextIsolation: true`, `nodeIntegration: false`,
`sandbox: true`, navigation/window-open denied, strict CSP, and every
filesystem IPC call is confined to the data root in the main process
(`resolveInsideRoot` rejects absolute/`..` escapes; covered by
`tests/standalone-nodefs.test.ts` at the repo root, which also round-trips a
notebook through a real folder in the plugin's exact on-disk format).

## Android

Implemented: the same renderer runs inside a Capacitor Android shell in
[`../android/`](../android/README.md), producing a signed sideload APK
(Galaxy Note 9 / tablets; minSdk 22, targetSdk 34) via
`.github/workflows/standalone-android.yml` (`android-v*` tags publish
releases). On Android the `window.librenotes` bridge is provided by
`src/renderer/androidBridge.ts` over app-private storage instead of
Electron IPC. Storage Access Framework vault-folder picking is a follow-up
(see the Android README). Stylus behavior benefits from the upstream engine
work — note the upstream README's known Android WebView S Pen long-press
limitation applies there too.

## License

GNU General Public License v3.0 or later (`GPL-3.0-or-later`). See `LICENSE`
at the repository root. Bundled pdfjs-dist is Apache-2.0; Electron and the
build tooling are MIT — all GPL-compatible (the root license audit covers the
plugin's dependencies; standalone deps are listed in `app/linux/package.json`).

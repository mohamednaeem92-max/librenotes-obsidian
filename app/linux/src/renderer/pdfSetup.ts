/*
 * LibreNotes Standalone (Linux) — bundled PDF.js setup.
 *
 * In Obsidian, `PdfImporter` obtains PDF.js via `loadPdfJs()` / the
 * `window.pdfjsLib` global. Standalone bundles pdfjs-dist itself and
 * publishes the same global, so the upstream importer/renderer work
 * unchanged, fully offline (worker is a local bundled asset).
 *
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

let installed = false;

export function setupPdfJs(): void {
  if (installed) return;
  installed = true;
  pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;
  const w = window as unknown as { pdfjsLib?: unknown };
  w.pdfjsLib = pdfjsLib;
}

declare global {
  interface Window {
    librenotes: import("../../electron/api").LibrenotesBridge;
  }
}

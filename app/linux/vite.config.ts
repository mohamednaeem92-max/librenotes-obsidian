/*
 * LibreNotes Standalone (Linux) — Vite config for the renderer bundle.
 * The only Obsidian API the reused core needs at runtime is
 * `PdfImporter`'s `loadPdfJs()`; it is aliased to a local shim backed by
 * the bundled pdfjs-dist build (see src/renderer/pdfSetup.ts).
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { defineConfig } from "vite";
import path from "node:path";

export default defineConfig({
  root: __dirname,
  base: "./",
  resolve: {
    alias: {
      obsidian: path.resolve(__dirname, "src/renderer/obsidian-shim.ts"),
    },
  },
  build: {
    outDir: "dist/renderer",
    emptyOutDir: true,
    target: "es2022",
    sourcemap: false,
  },
});

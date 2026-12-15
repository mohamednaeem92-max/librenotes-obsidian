/*
 * LibreNotes Standalone (Linux) — typed bridge between the sandboxed
 * renderer and the Electron main process. Shared by preload, main, and
 * the renderer (type-only import there, so no Electron code reaches the UI).
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export type MenuAction =
  | "change-folder"
  | "new-notebook"
  | "import-pdf"
  | "save-page"
  | "export-png"
  | "undo"
  | "redo"
  | "zoom-in"
  | "zoom-out"
  | "zoom-fit"
  | "prev-page"
  | "next-page"
  | "add-page";

export interface AppState {
  /** Absolute data root (vault-like folder containing `Notebooks/`). */
  dataRoot: string;
}

export interface PickedPdf {
  name: string;
  bytes: Uint8Array;
}

export interface ListedFiles {
  files: string[];
  folders: string[];
}

export interface LibrenotesBridge {
  getState(): Promise<AppState>;
  /** Returns the new data root, or null when the dialog was cancelled. */
  pickDataRoot(): Promise<string | null>;
  /** Returns the picked PDF's name + bytes, or null when cancelled. */
  pickPdf(): Promise<PickedPdf | null>;
  /** Shows a save dialog and writes PNG bytes. Returns the path or null. */
  savePng(data: Uint8Array, defaultName: string): Promise<string | null>;
  onMenu(listener: (action: MenuAction) => void): () => void;
  fs: {
    exists(p: string): Promise<boolean>;
    readText(p: string): Promise<string>;
    writeText(p: string, content: string): Promise<void>;
    readBinary(p: string): Promise<Uint8Array>;
    writeBinary(p: string, data: Uint8Array): Promise<void>;
    mkdir(p: string): Promise<void>;
    remove(p: string): Promise<void>;
    rmdir(p: string, recursive: boolean): Promise<void>;
    rename(oldPath: string, newPath: string): Promise<void>;
    list(dirPath: string): Promise<ListedFiles>;
    stat(
      p: string,
    ): Promise<{ mtime: number; size: number; type: "file" | "folder" } | null>;
  };
}

/*
 * LibreNotes Standalone (Linux) — Node filesystem adapter.
 *
 * Implements the exact same `FileSystemAdapter` contract the Obsidian plugin
 * uses against a vault, backed by a plain folder on disk (the data root).
 * This is what makes standalone notebooks byte-compatible with the plugin:
 * point the data root at an Obsidian vault and its `Notebooks/` folder is
 * picked up unchanged; point Obsidian at a standalone data root and the
 * same files open there.
 *
 * Pure Node (no Electron imports) so it is unit-testable headlessly.
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { promises as fs } from "node:fs";
import path from "node:path";
import type { FileSystemAdapter, ListedFiles } from "../../../src/notebook/FileSystemAdapter";
import { joinVaultPath } from "../../../src/utils/sanitize";

/**
 * Resolves a vault-style relative path inside `root`, rejecting anything
 * absolute or escaping the root via `..`. Exported for tests.
 */
export function resolveInsideRoot(root: string, relPath: string): string {
  const rootAbs = path.resolve(root);
  const clean = relPath.replace(/\\/g, "/");
  if (path.isAbsolute(clean) || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(clean)) {
    throw new Error(`Absolute paths are not allowed inside the data folder: ${relPath}`);
  }
  const segments = clean.split("/").filter((seg) => seg.length > 0 && seg !== ".");
  const resolved = path.resolve(rootAbs, ...segments);
  if (resolved !== rootAbs && !resolved.startsWith(rootAbs + path.sep)) {
    throw new Error(`Path escapes the data folder: ${relPath}`);
  }
  return resolved;
}

export class NodeFileSystemAdapter implements FileSystemAdapter {
  constructor(private readonly getRoot: () => string) {}

  private resolve(relPath: string): string {
    return resolveInsideRoot(this.getRoot(), relPath);
  }

  private async ensureParentDirs(absPath: string): Promise<void> {
    await fs.mkdir(path.dirname(absPath), { recursive: true });
  }

  async exists(p: string): Promise<boolean> {
    // Resolve outside the try: containment violations must throw, while a
    // merely-missing file inside the root is a normal `false`.
    const abs = this.resolve(p);
    try {
      await fs.access(abs);
      return true;
    } catch {
      return false;
    }
  }

  async readText(p: string): Promise<string> {
    return fs.readFile(this.resolve(p), "utf8");
  }

  async writeText(p: string, content: string): Promise<void> {
    const abs = this.resolve(p);
    await this.ensureParentDirs(abs);
    await fs.writeFile(abs, content, "utf8");
  }

  async readBinary(p: string): Promise<Uint8Array> {
    const buf = await fs.readFile(this.resolve(p));
    return new Uint8Array(buf);
  }

  async writeBinary(p: string, data: Uint8Array): Promise<void> {
    const abs = this.resolve(p);
    await this.ensureParentDirs(abs);
    await fs.writeFile(abs, Buffer.from(data));
  }

  async mkdir(p: string): Promise<void> {
    await fs.mkdir(this.resolve(p), { recursive: true });
  }

  async remove(p: string): Promise<void> {
    await fs.rm(this.resolve(p), { force: true });
  }

  async rmdir(p: string, recursive: boolean): Promise<void> {
    await fs.rm(this.resolve(p), { recursive, force: true });
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    const from = this.resolve(oldPath);
    const to = this.resolve(newPath);
    await this.ensureParentDirs(to);
    await fs.rename(from, to);
  }

  async list(dirPath: string): Promise<ListedFiles> {
    const abs = this.resolve(dirPath);
    let entries;
    try {
      entries = await fs.readdir(abs, { withFileTypes: true });
    } catch {
      return { files: [], folders: [] };
    }
    const prefix = dirPath.replace(/\\/g, "/").replace(/\/+$/, "");
    const files: string[] = [];
    const folders: string[] = [];
    for (const entry of entries) {
      const full = prefix ? joinVaultPath(prefix, entry.name) : entry.name;
      if (entry.isDirectory()) {
        folders.push(full);
      } else {
        files.push(full);
      }
    }
    files.sort();
    folders.sort();
    return { files, folders };
  }

  async stat(
    p: string,
  ): Promise<{ mtime: number; size: number; type: "file" | "folder" } | null> {
    try {
      const st = await fs.lstat(this.resolve(p));
      return {
        mtime: st.mtimeMs,
        size: st.size,
        type: st.isDirectory() ? "folder" : "file",
      };
    } catch {
      return null;
    }
  }
}

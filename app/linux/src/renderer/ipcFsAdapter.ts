/*
 * LibreNotes Standalone (Linux) — renderer-side FileSystemAdapter.
 * Forwards every call to the main process, where NodeFileSystemAdapter
 * confines paths to the chosen data root.
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { FileSystemAdapter, ListedFiles } from "../../../../src/notebook/FileSystemAdapter";

export class IpcFileSystemAdapter implements FileSystemAdapter {
  async exists(p: string): Promise<boolean> {
    return window.librenotes.fs.exists(p);
  }

  async readText(p: string): Promise<string> {
    return window.librenotes.fs.readText(p);
  }

  async writeText(p: string, content: string): Promise<void> {
    await window.librenotes.fs.writeText(p, content);
  }

  async readBinary(p: string): Promise<Uint8Array> {
    const data = await window.librenotes.fs.readBinary(p);
    return data instanceof Uint8Array ? data : new Uint8Array(data);
  }

  async writeBinary(p: string, data: Uint8Array): Promise<void> {
    await window.librenotes.fs.writeBinary(p, data);
  }

  async mkdir(p: string): Promise<void> {
    await window.librenotes.fs.mkdir(p);
  }

  async remove(p: string): Promise<void> {
    await window.librenotes.fs.remove(p);
  }

  async rmdir(p: string, recursive: boolean): Promise<void> {
    await window.librenotes.fs.rmdir(p, recursive);
  }

  async rename(oldPath: string, newPath: string): Promise<void> {
    await window.librenotes.fs.rename(oldPath, newPath);
  }

  async list(dirPath: string): Promise<ListedFiles> {
    return window.librenotes.fs.list(dirPath);
  }

  async stat(
    p: string,
  ): Promise<{ mtime: number; size: number; type: "file" | "folder" } | null> {
    return window.librenotes.fs.stat(p);
  }
}

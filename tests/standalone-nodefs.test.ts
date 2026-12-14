/*
 * LibreNotes Standalone (Linux) — NodeFileSystemAdapter interop test.
 *
 * Proves the standalone app's on-disk layout is exactly the plugin's open
 * format (FORMAT.md): a notebook created through NotebookStore on a real
 * folder produces notebook.json / pages/*.ink / <Title>.note.md on disk,
 * reloads through a fresh store instance, and paths cannot escape the root.
 *
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { describe, expect, it } from "vitest";
import { promises as fs } from "node:fs";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NodeFileSystemAdapter } from "../app/linux/electron/nodeFs";
import { NotebookStore } from "../src/notebook/NotebookStore";
import type { Stroke } from "../src/types/ink";

describe("standalone NodeFileSystemAdapter", () => {
  it("creates, saves and reloads a notebook in the plugin's on-disk format", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "librenotes-standalone-"));
    try {
      const adapter = new NodeFileSystemAdapter(() => root);
      const store = new NotebookStore(adapter, "Notebooks");

      const created = await store.createNotebook({
        title: "Standalone Test",
        template: { kind: "ruled-college", paperTint: "cream" },
      });
      expect(created.handle.metadata.title).toBe("Standalone Test");

      // On-disk layout matches FORMAT.md, readable by the Obsidian plugin.
      const nbDir = path.join(root, "Notebooks", "Standalone Test");
      expect(existsSync(path.join(nbDir, "notebook.json"))).toBe(true);
      expect(existsSync(path.join(nbDir, "pages", "001.ink"))).toBe(true);
      expect(existsSync(path.join(nbDir, "Standalone Test.note.md"))).toBe(true);
      const pageJson = JSON.parse(
        await fs.readFile(path.join(nbDir, "pages", "001.ink"), "utf8"),
      ) as { formatVersion: number; strokes: unknown[] };
      expect(pageJson.formatVersion).toBe(1);
      expect(pageJson.strokes).toEqual([]);

      // Draw a stroke, save through the store, reload through a fresh store.
      const stroke: Stroke = {
        id: "str_standalone_test",
        points: [
          { x: 10, y: 10, pressure: 0.5, tiltX: 0, tiltY: 0, timestamp: 1 },
          { x: 100, y: 50, pressure: 0.6, tiltX: 0, tiltY: 0, timestamp: 2 },
        ],
        style: {
          brush: "ballpoint",
          width: 2.4,
          color: "#1a1d24",
          opacity: 1,
          smoothing: 0.45,
          pressureSensitivity: 0.75,
          tiltSensitivity: 0.6,
        },
        bbox: { minX: 0, minY: 0, maxX: 110, maxY: 60 },
        createdAt: 1,
        layer: "ink",
        inputKind: "mouse",
      };
      const page = created.pages[0];
      page.strokes.push(stroke);
      await store.savePage(created.handle, page, created.pages, created.index);

      const store2 = new NotebookStore(new NodeFileSystemAdapter(() => root), "Notebooks");
      const listed = await store2.listNotebooks();
      expect(listed).toHaveLength(1);
      expect(listed[0].metadata.title).toBe("Standalone Test");

      const reloaded = await store2.loadNotebook(created.handle.dirPath);
      expect(reloaded.pages).toHaveLength(1);
      expect(reloaded.pages[0].strokes).toHaveLength(1);
      expect(reloaded.pages[0].strokes[0].style.color).toBe("#1a1d24");
      expect(reloaded.pages[0].strokes[0].points).toHaveLength(2);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });

  it("rejects paths that escape the data root", async () => {
    const root = await fs.mkdtemp(path.join(os.tmpdir(), "librenotes-standalone-"));
    try {
      const adapter = new NodeFileSystemAdapter(() => root);
      await expect(adapter.readText("../outside.txt")).rejects.toThrow(/escapes/);
      await expect(adapter.writeText("/etc/passwd", "x")).rejects.toThrow(/Absolute/);
      await expect(adapter.exists("Notebooks/../../secret")).rejects.toThrow(/escapes/);
    } finally {
      await fs.rm(root, { recursive: true, force: true });
    }
  });
});

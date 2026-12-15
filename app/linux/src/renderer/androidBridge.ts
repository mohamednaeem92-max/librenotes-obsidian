/*
 * LibreNotes Standalone — Android (Capacitor) bridge.
 *
 * The Electron build provides `window.librenotes` from its preload script.
 * This module provides the same LibrenotesBridge API inside the Capacitor
 * Android WebView, backed by @capacitor/filesystem in app-private storage
 * (Directory.Data — no storage permissions needed on any Android version,
 * including Android 10 on the Galaxy Note 9). Notebooks therefore live in
 * the app sandbox; use PNG export (share sheet) or a future SAF picker to
 * move files off-device.
 *
 * Loaded via dynamic import only when running natively under Capacitor,
 * so the Electron bundle never executes this code.
 *
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import type { LibrenotesBridge } from "../../electron/api";

const DATA_ROOT_LABEL = "App storage · LibreNotes";
const ROOT_PREFIX = "LibreNotes";

/**
 * Normalizes a vault-style relative path, rejecting absolute paths and
 * `..` escapes above the data root (mirrors the Electron main-process
 * confinement in nodeFs.ts).
 */
function normalizeRelPath(relPath: string): string {
  const clean = relPath.replace(/\\/g, "/");
  if (clean.startsWith("/") || /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(clean)) {
    throw new Error(`Absolute paths are not allowed inside the data folder: ${relPath}`);
  }
  const stack: string[] = [];
  for (const seg of clean.split("/")) {
    if (seg === "" || seg === ".") continue;
    if (seg === "..") {
      if (stack.length === 0) {
        throw new Error(`Path escapes the data folder: ${relPath}`);
      }
      stack.pop();
      continue;
    }
    stack.push(seg);
  }
  return stack.join("/");
}

function joinVault(...parts: string[]): string {
  return parts.filter((p) => p.length > 0).join("/");
}

/** Chunked base64 <-> bytes (avoids call-stack limits on large PDFs). */
function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) {
    binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function pickPdfViaInput(): Promise<{ name: string; bytes: Uint8Array } | null> {
  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = "application/pdf,.pdf";
    input.style.display = "none";
    const cleanup = (): void => input.remove();
    input.addEventListener(
      "change",
      () => {
        const file = input.files?.[0];
        cleanup();
        if (!file) {
          resolve(null);
          return;
        }
        void file
          .arrayBuffer()
          .then((buf) => resolve({ name: file.name, bytes: new Uint8Array(buf) }))
          .catch(() => resolve(null));
      },
      { once: true },
    );
    input.addEventListener(
      "cancel",
      () => {
        cleanup();
        resolve(null);
      },
      { once: true },
    );
    document.body.appendChild(input);
    input.click();
  });
}

export function isCapacitorNative(): boolean {
  const cap = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return typeof cap?.isNativePlatform === "function" && cap.isNativePlatform();
}

/**
 * Installs `window.librenotes` when running in the Capacitor Android app.
 * Returns true when a bridge is available afterwards (Electron or Android).
 */
export async function installAndroidBridgeIfNeeded(): Promise<boolean> {
  if (window.librenotes) return true; // Electron preload already provided it.
  if (!isCapacitorNative()) return false;

  const { Filesystem, Directory, Encoding } = await import("@capacitor/filesystem");
  const DATA = Directory.Data;

  const phys = (rel: string): string => {
    const normalized = normalizeRelPath(rel);
    return normalized ? `${ROOT_PREFIX}/${normalized}` : ROOT_PREFIX;
  };

  // Capacitor's Android mkdir(recursive) rejects with "Directory exists"
  // when any segment already exists (unlike Node/InMemory adapters, whose
  // mkdir is idempotent and which NotebookStore relies on). Treat an
  // existing directory as success.
  const safeMkdir = async (rel: string): Promise<void> => {
    try {
      await Filesystem.mkdir({ path: phys(rel), directory: DATA, recursive: true });
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (!/exist/i.test(message)) throw err;
      const info = await Filesystem.stat({ path: phys(rel), directory: DATA }).catch(() => null);
      if (!info || info.type !== "directory") throw err;
    }
  };

  const ensureParent = async (rel: string): Promise<void> => {
    const normalized = normalizeRelPath(rel);
    const slash = normalized.lastIndexOf("/");
    if (slash <= 0) return;
    await safeMkdir(normalized.slice(0, slash));
  };

  const bridge: LibrenotesBridge = {
    getState: async () => ({ dataRoot: DATA_ROOT_LABEL }),

    // Android MVP stores notebooks in app-private storage; there is no
    // folder picker yet (a SAF picker is a follow-up). Returning the
    // current root keeps the UI flow intact.
    pickDataRoot: async () => DATA_ROOT_LABEL,

    pickPdf: () => pickPdfViaInput(),

    savePng: async (data, defaultName) => {
      const safeName = defaultName.replace(/[\\/]/g, "-") || "page.png";
      // Prefer the Android share sheet so the user can save the PNG to
      // Photos/Files/any app; fall back to app storage when unsupported.
      try {
        const file = new File([data.slice().buffer], safeName, { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: safeName });
          return `Shared: ${safeName}`;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") return null;
        // Fall through to the internal-storage copy.
      }
      const rel = `LibreNotes-Exports/${safeName}`;
      await safeMkdir("LibreNotes-Exports");
      await Filesystem.writeFile({
        path: phys(rel),
        directory: DATA,
        data: bytesToBase64(data),
      });
      return `App storage/${rel}`;
    },

    onMenu: () => () => undefined,

    fs: {
      exists: async (p) => {
        try {
          await Filesystem.stat({ path: phys(p), directory: DATA });
          return true;
        } catch {
          return false;
        }
      },
      readText: async (p) => {
        const result = await Filesystem.readFile({
          path: phys(p),
          directory: DATA,
          encoding: Encoding.UTF8,
        });
        return typeof result.data === "string" ? result.data : await result.data.text();
      },
      writeText: async (p, content) => {
        await ensureParent(p);
        await Filesystem.writeFile({
          path: phys(p),
          directory: DATA,
          data: content,
          encoding: Encoding.UTF8,
        });
      },
      readBinary: async (p) => {
        const result = await Filesystem.readFile({ path: phys(p), directory: DATA });
        return typeof result.data === "string"
          ? base64ToBytes(result.data)
          : new Uint8Array(await result.data.arrayBuffer());
      },
      writeBinary: async (p, data) => {
        await ensureParent(p);
        await Filesystem.writeFile({
          path: phys(p),
          directory: DATA,
          data: bytesToBase64(data),
        });
      },
      mkdir: async (p) => {
        await safeMkdir(p);
      },
      remove: async (p) => {
        await Filesystem.deleteFile({ path: phys(p), directory: DATA });
      },
      rmdir: async (p, recursive) => {
        await Filesystem.rmdir({ path: phys(p), directory: DATA, recursive });
      },
      rename: async (oldPath, newPath) => {
        await ensureParent(newPath);
        await Filesystem.rename({
          from: phys(oldPath),
          to: phys(newPath),
          directory: DATA,
          toDirectory: DATA,
        });
      },
      list: async (dirPath) => {
        try {
          const result = await Filesystem.readdir({ path: phys(dirPath), directory: DATA });
          const prefix = normalizeRelPath(dirPath);
          const files: string[] = [];
          const folders: string[] = [];
          for (const entry of result.files) {
            const full = prefix ? joinVault(prefix, entry.name) : entry.name;
            if (entry.type === "directory") folders.push(full);
            else files.push(full);
          }
          files.sort();
          folders.sort();
          return { files, folders };
        } catch {
          return { files: [], folders: [] };
        }
      },
      stat: async (p) => {
        try {
          const result = await Filesystem.stat({ path: phys(p), directory: DATA });
          return {
            mtime: result.mtime,
            size: result.size,
            type: result.type === "directory" ? "folder" : "file",
          };
        } catch {
          return null;
        }
      },
    },
  };

  (window as unknown as { librenotes: LibrenotesBridge }).librenotes = bridge;
  return true;
}

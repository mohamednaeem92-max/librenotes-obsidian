/*
 * LibreNotes Standalone (Linux) — preload bridge.
 * Exposes only the typed LibrenotesBridge API; the renderer stays sandboxed
 * with contextIsolation on and no Node integration.
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { contextBridge, ipcRenderer } from "electron";
import type { LibrenotesBridge, MenuAction } from "./api";

const bridge: LibrenotesBridge = {
  getState: () => ipcRenderer.invoke("app:get-state"),
  pickDataRoot: () => ipcRenderer.invoke("app:pick-data-root"),
  pickPdf: () => ipcRenderer.invoke("dialog:pick-pdf"),
  savePng: (data, defaultName) => ipcRenderer.invoke("dialog:save-png", data, defaultName),
  onMenu: (listener) => {
    const handler = (_event: unknown, action: MenuAction): void => listener(action);
    ipcRenderer.on("menu:action", handler);
    return () => ipcRenderer.removeListener("menu:action", handler);
  },
  fs: {
    exists: (p) => ipcRenderer.invoke("fs:exists", p),
    readText: (p) => ipcRenderer.invoke("fs:read-text", p),
    writeText: (p, content) => ipcRenderer.invoke("fs:write-text", p, content),
    readBinary: (p) => ipcRenderer.invoke("fs:read-binary", p),
    writeBinary: (p, data) => ipcRenderer.invoke("fs:write-binary", p, data),
    mkdir: (p) => ipcRenderer.invoke("fs:mkdir", p),
    remove: (p) => ipcRenderer.invoke("fs:remove", p),
    rmdir: (p, recursive) => ipcRenderer.invoke("fs:rmdir", p, recursive),
    rename: (oldPath, newPath) => ipcRenderer.invoke("fs:rename", oldPath, newPath),
    list: (p) => ipcRenderer.invoke("fs:list", p),
    stat: (p) => ipcRenderer.invoke("fs:stat", p),
  },
};

contextBridge.exposeInMainWorld("librenotes", bridge);

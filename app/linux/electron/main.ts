/*
 * LibreNotes Standalone (Linux) — Electron main process.
 *
 * Owns the window, the native dialogs, the app menu, and every filesystem
 * operation (the renderer talks to a data-root-confined Node adapter over
 * IPC; see nodeFs.ts). The renderer is sandboxed with no Node access.
 *
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { app, BrowserWindow, dialog, ipcMain, Menu, type MenuItemConstructorOptions } from "electron";
import { promises as fs } from "node:fs";
import { existsSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { NodeFileSystemAdapter } from "./nodeFs";
import type { MenuAction } from "./api";

interface StandaloneSettings {
  dataRoot: string;
}

let mainWindow: BrowserWindow | null = null;
let dataRoot = path.join(os.homedir(), "LibreNotes");

function settingsPath(): string {
  return path.join(app.getPath("userData"), "settings.json");
}

async function loadSettings(): Promise<void> {
  try {
    const raw = await fs.readFile(settingsPath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<StandaloneSettings>;
    if (typeof parsed.dataRoot === "string" && parsed.dataRoot.length > 0) {
      dataRoot = parsed.dataRoot;
    }
  } catch {
    // First run: keep the default ~/LibreNotes root.
  }
}

async function saveSettings(): Promise<void> {
  const settings: StandaloneSettings = { dataRoot };
  await fs.mkdir(path.dirname(settingsPath()), { recursive: true });
  await fs.writeFile(settingsPath(), JSON.stringify(settings, null, 2), "utf8");
}

function adapter(): NodeFileSystemAdapter {
  return new NodeFileSystemAdapter(() => dataRoot);
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string") {
    throw new Error(`Invalid argument for ${name}: expected string`);
  }
  return value;
}

function requireBytes(value: unknown, name: string): Uint8Array {
  if (!(value instanceof Uint8Array)) {
    throw new Error(`Invalid argument for ${name}: expected binary data`);
  }
  return value;
}

function registerIpc(): void {
  ipcMain.handle("app:get-state", () => ({ dataRoot }));

  ipcMain.handle("app:pick-data-root", async () => {
    const result = await dialog.showOpenDialog({
      title: "Choose LibreNotes data folder (a vault root containing Notebooks/)",
      properties: ["openDirectory", "createDirectory"],
      defaultPath: dataRoot,
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    dataRoot = result.filePaths[0];
    await fs.mkdir(dataRoot, { recursive: true });
    await saveSettings();
    return dataRoot;
  });

  ipcMain.handle("dialog:pick-pdf", async () => {
    const result = await dialog.showOpenDialog({
      title: "Import a PDF as a new LibreNotes notebook",
      properties: ["openFile"],
      filters: [{ name: "PDF document", extensions: ["pdf"] }],
    });
    if (result.canceled || result.filePaths.length === 0) return null;
    const filePath = result.filePaths[0];
    const bytes = await fs.readFile(filePath);
    return { name: path.basename(filePath), bytes: new Uint8Array(bytes) };
  });

  ipcMain.handle("dialog:save-png", async (_event, rawData: unknown, rawName: unknown) => {
    const data = requireBytes(rawData, "savePng.data");
    const defaultName = path.basename(requireString(rawName, "savePng.defaultName")) || "page.png";
    const result = await dialog.showSaveDialog({
      title: "Export page as PNG",
      defaultPath: defaultName,
      filters: [{ name: "PNG image", extensions: ["png"] }],
    });
    if (result.canceled || !result.filePath) return null;
    await fs.writeFile(result.filePath, Buffer.from(data));
    return result.filePath;
  });

  // Data-root-confined filesystem (see nodeFs.ts for the contract).
  ipcMain.handle("fs:exists", (_e, p: unknown) => adapter().exists(requireString(p, "path")));
  ipcMain.handle("fs:read-text", (_e, p: unknown) => adapter().readText(requireString(p, "path")));
  ipcMain.handle("fs:write-text", (_e, p: unknown, content: unknown) =>
    adapter().writeText(requireString(p, "path"), requireString(content, "content")),
  );
  ipcMain.handle("fs:read-binary", (_e, p: unknown) =>
    adapter().readBinary(requireString(p, "path")),
  );
  ipcMain.handle("fs:write-binary", (_e, p: unknown, data: unknown) =>
    adapter().writeBinary(requireString(p, "path"), requireBytes(data, "data")),
  );
  ipcMain.handle("fs:mkdir", (_e, p: unknown) => adapter().mkdir(requireString(p, "path")));
  ipcMain.handle("fs:remove", (_e, p: unknown) => adapter().remove(requireString(p, "path")));
  ipcMain.handle("fs:rmdir", (_e, p: unknown, recursive: unknown) =>
    adapter().rmdir(requireString(p, "path"), recursive === true),
  );
  ipcMain.handle("fs:rename", (_e, oldPath: unknown, newPath: unknown) =>
    adapter().rename(requireString(oldPath, "oldPath"), requireString(newPath, "newPath")),
  );
  ipcMain.handle("fs:list", (_e, p: unknown) => adapter().list(requireString(p, "path")));
  ipcMain.handle("fs:stat", (_e, p: unknown) => adapter().stat(requireString(p, "path")));
}

function sendMenu(action: MenuAction): void {
  mainWindow?.webContents.send("menu:action", action);
}

function buildMenu(): void {
  const template: MenuItemConstructorOptions[] = [
    {
      label: "File",
      submenu: [
        {
          label: "Change Data Folder…",
          accelerator: "CmdOrCtrl+Shift+O",
          click: () => sendMenu("change-folder"),
        },
        {
          label: "New Notebook…",
          accelerator: "CmdOrCtrl+N",
          click: () => sendMenu("new-notebook"),
        },
        {
          label: "Import PDF…",
          accelerator: "CmdOrCtrl+I",
          click: () => sendMenu("import-pdf"),
        },
        { type: "separator" },
        {
          label: "Save Page",
          accelerator: "CmdOrCtrl+S",
          click: () => sendMenu("save-page"),
        },
        {
          label: "Export Page as PNG…",
          accelerator: "CmdOrCtrl+E",
          click: () => sendMenu("export-png"),
        },
        { type: "separator" },
        { role: "quit" },
      ],
    },
    {
      label: "Edit",
      submenu: [
        { label: "Undo", accelerator: "CmdOrCtrl+Z", click: () => sendMenu("undo") },
        { label: "Redo", accelerator: "CmdOrCtrl+Shift+Z", click: () => sendMenu("redo") },
        { type: "separator" },
        { label: "Add Page", click: () => sendMenu("add-page") },
      ],
    },
    {
      label: "View",
      submenu: [
        { label: "Previous Page", click: () => sendMenu("prev-page") },
        { label: "Next Page", click: () => sendMenu("next-page") },
        { type: "separator" },
        { label: "Zoom In", accelerator: "CmdOrCtrl+=", click: () => sendMenu("zoom-in") },
        { label: "Zoom Out", accelerator: "CmdOrCtrl+-", click: () => sendMenu("zoom-out") },
        { label: "Fit Page", accelerator: "CmdOrCtrl+0", click: () => sendMenu("zoom-fit") },
        { type: "separator" },
        { role: "reload" },
        ...(app.isPackaged ? [] : [{ role: "toggleDevTools" as const }]),
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

async function createWindow(): Promise<void> {
  const iconPath = path.join(__dirname, "..", "build", "icon.png");
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 820,
    minWidth: 900,
    minHeight: 600,
    title: "LibreNotes Standalone",
    ...(existsSync(iconPath) ? { icon: iconPath } : {}),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  mainWindow.webContents.on("will-navigate", (event, url) => {
    const devUrl = process.env.LIBRENOTES_DEV_URL;
    if (!url.startsWith("file://") && !(devUrl && url.startsWith(devUrl))) {
      event.preventDefault();
    }
  });

  const devUrl = process.env.LIBRENOTES_DEV_URL;
  if (devUrl) {
    await mainWindow.loadURL(devUrl);
  } else {
    await mainWindow.loadFile(path.join(__dirname, "renderer", "index.html"));
  }

  mainWindow.on("closed", () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  await loadSettings();
  await fs.mkdir(dataRoot, { recursive: true });
  registerIpc();
  buildMenu();
  await createWindow();

  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      void createWindow();
    }
  });
});

app.on("window-all-closed", () => {
  app.quit();
});

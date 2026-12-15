/*
 * LibreNotes Standalone (Linux) — minimal `obsidian` module shim.
 *
 * The reused core modules never import the Obsidian UI/building-block
 * classes; the single runtime dependency is `PdfImporter`'s
 * `loadPdfJs()`, which in Obsidian returns their bundled PDF.js. Here it
 * returns the locally bundled pdfjs-dist set up in pdfSetup.ts. The other
 * exports are inert insurance so an incidental import fails soft instead
 * of breaking the bundle.
 *
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

export async function loadPdfJs(): Promise<unknown> {
  const w = window as unknown as { pdfjsLib?: unknown };
  return w.pdfjsLib ?? null;
}

export class Notice {
  constructor(public message: string, public timeout?: number) {}
}

export class Plugin {
  app: unknown = {};
  async loadData(): Promise<unknown> {
    return null;
  }
  async saveData(_data: unknown): Promise<void> {}
}

export class ItemView {
  contentEl: unknown = {};
  app: unknown = {};
  leaf: unknown;
  constructor(leaf?: unknown) {
    this.leaf = leaf;
  }
}

export class Modal {
  contentEl: unknown = {};
  constructor(public app?: unknown) {}
  open(): void {}
  close(): void {}
}

export class PluginSettingTab {
  containerEl: unknown = {};
  constructor(
    public app?: unknown,
    public plugin?: unknown,
  ) {}
}

export class Setting {
  constructor(_el?: unknown) {}
  setName(_n: string): this {
    return this;
  }
  setDesc(_d: string): this {
    return this;
  }
  addText(_cb: unknown): this {
    return this;
  }
  addToggle(_cb: unknown): this {
    return this;
  }
  addSlider(_cb: unknown): this {
    return this;
  }
  addDropdown(_cb: unknown): this {
    return this;
  }
  addButton(_cb: unknown): this {
    return this;
  }
}

export class TFile {
  path = "";
  basename = "";
}

export function addIcon(_iconId: string, _svgContent: string): void {}

export function requireApiVersion(_version: string): boolean {
  return false;
}

export const Platform = {
  isDesktop: true,
  isLinux: true,
  isMobile: false,
  isAndroid: false,
  isIos: false,
  isMacOS: false,
  isWin: false,
};

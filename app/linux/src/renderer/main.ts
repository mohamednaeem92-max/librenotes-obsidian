/*
 * LibreNotes Standalone (Linux) — renderer UI controller.
 *
 * A deliberately thin shell over the upstream core (which stays untouched):
 * NotebookStore for the open on-disk format, PageRenderer/BrushEngine for
 * drawing, StrokeEngine for capture, EraserEngine for vector erasing, and
 * PdfImporter for PDF notebooks. Everything the plugin renders from a
 * PageData (templates, elements, PDF backgrounds) renders here too;
 * elements created in the plugin are preserved verbatim on save.
 *
 * MVP scope: library, create notebook, paginated canvas (pen/eraser/pan,
 * undo/redo, autosave), add/delete pages, PDF import + background
 * rendering, PNG export. Deferred: audio, lectures/instructor mode,
 * text-element editing, lasso/stickers/ruler tools.
 *
 * Copyright (C) 2026 Barış Bayraktar & LibreNotes Contributors
 * SPDX-License-Identifier: GPL-3.0-or-later
 */

import { NotebookStore, type LoadedNotebook, type NotebookHandle } from "../../../../src/notebook/NotebookStore";
import { PageRenderer } from "../../../../src/canvas/PageRenderer";
import { Viewport } from "../../../../src/canvas/Viewport";
import { BrushEngine } from "../../../../src/ink/BrushEngine";
import { StrokeEngine } from "../../../../src/ink/StrokeEngine";
import { EraserEngine } from "../../../../src/ink/EraserEngine";
import { PdfImporter } from "../../../../src/pdf/PdfImporter";
import { TEMPLATE_CATALOG } from "../../../../src/templates/TemplateRenderer";
import { DEFAULT_SETTINGS } from "../../../../src/types/settings";
import {
  STANDARD_PAGE_SIZES,
  type PageData,
  type PageOrientation,
  type PageSizePreset,
  type TemplateKind,
} from "../../../../src/types/notebook";
import type { BrushType, PointerInputKind, Stroke, StrokeStyle } from "../../../../src/types/ink";
import { joinVaultPath } from "../../../../src/utils/sanitize";
import { setupPdfJs } from "./pdfSetup";
import { installAndroidBridgeIfNeeded, isCapacitorNative } from "./androidBridge";
import { IpcFileSystemAdapter } from "./ipcFsAdapter";
import type { MenuAction } from "../../electron/api";
import "./styles.css";

// Obsidian exposes a global `createEl()` DOM helper that a few core modules
// (PdfImporter, RichText) call. Polyfill it before any of them run.
const globalRecord = window as unknown as Record<string, unknown>;
if (typeof globalRecord.createEl !== "function") {
  globalRecord.createEl = (tag: string): HTMLElement => document.createElement(tag);
}
setupPdfJs();

type Tool = "pen" | "eraser" | "pan";

const BRUSH_OPTIONS: { value: BrushType; label: string }[] = [
  { value: "fountain", label: "Fountain pen" },
  { value: "ballpoint", label: "Ballpoint" },
  { value: "felt", label: "Felt / marker" },
  { value: "brush", label: "Brush" },
  { value: "pencil", label: "Pencil" },
  { value: "highlighter-chisel", label: "Highlighter (chisel)" },
  { value: "highlighter-round", label: "Highlighter (round)" },
];

const COLOR_SWATCHES = ["#1a1d24", "#dc2626", "#2563eb", "#059669", "#d97706", "#7c3aed", "#db2777"];

/** Small DOM helper (no innerHTML anywhere). */
function h(
  tag: string,
  props: Record<string, string | boolean> = {},
  ...children: (Node | string)[]
): HTMLElement {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === true) el.setAttribute(key, "");
    else if (value !== false) el.setAttribute(key, String(value));
  }
  for (const child of children) {
    el.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return el;
}

class StandaloneApp {
  private store: NotebookStore;
  private handles: NotebookHandle[] = [];
  private loaded: LoadedNotebook | null = null;
  private pageIndex = 0;

  private readonly viewport = new Viewport();
  private readonly strokeEngine = new StrokeEngine();
  private readonly brushEngine = new BrushEngine(this.strokeEngine);
  private readonly pageRenderer = new PageRenderer(this.brushEngine);
  private readonly eraser = new EraserEngine();
  private readonly pdfImporter = new PdfImporter();

  // Per-notebook asset caches (cleared on notebook switch).
  private imageCache = new Map<string, HTMLImageElement>();
  private pdfBgCache = new Map<string, HTMLCanvasElement>();
  private pdfBgPending = new Map<string, Promise<HTMLCanvasElement | null>>();
  private pdfBytesCache = new Map<string, Uint8Array>();

  // Gesture state.
  private tool: Tool = "pen";
  private gestureTool: Tool | null = null;
  private activePointerId: number | null = null;
  private drawing = false;
  private erasing = false;
  private panning = false;
  private gestureChanged = false;
  private lastWorld = { x: 0, y: 0 };
  private lastScreen = { x: 0, y: 0 };
  private pointers = new Map<number, { x: number; y: number; type: string }>();
  private pinchDist = 0;
  private pinchMid = { x: 0, y: 0 };
  private spaceDown = false;

  // Undo/redo via stroke-array snapshots (bounded; core engines untouched).
  private undoStack: Stroke[][] = [];
  private redoStack: Stroke[][] = [];

  // Autosave.
  private dirty = false;
  private saveTimer: number | null = null;

  private hasFitted = false;
  private cssW = 0;
  private cssH = 0;

  // DOM refs (assigned in buildDom).
  private dataRootLabel!: HTMLElement;
  private listEl!: HTMLElement;
  private searchInput!: HTMLInputElement;
  private canvas!: HTMLCanvasElement;
  private canvasWrap!: HTMLElement;
  private statusEl!: HTMLElement;
  private saveStatusEl!: HTMLElement;
  private pageLabelEl!: HTMLElement;
  private zoomLabelEl!: HTMLElement;
  private brushSelect!: HTMLSelectElement;
  private colorInput!: HTMLInputElement;
  private widthInput!: HTMLInputElement;
  private widthLabel!: HTMLElement;
  private createPanel!: HTMLElement;
  private createTitle!: HTMLInputElement;
  private createTemplate!: HTMLSelectElement;
  private createSize!: HTMLSelectElement;
  private createOrientation!: HTMLSelectElement;
  private importOverlay!: HTMLElement;
  private toolButtons = new Map<Tool, HTMLElement>();
  private swatchButtons: HTMLElement[] = [];
  private undoBtn!: HTMLButtonElement;
  private redoBtn!: HTMLButtonElement;
  private prevPageBtn!: HTMLButtonElement;
  private nextPageBtn!: HTMLButtonElement;
  private addPageBtn!: HTMLButtonElement;
  private deletePageBtn!: HTMLButtonElement;
  private clearPageBtn!: HTMLButtonElement;
  private exportBtn!: HTMLButtonElement;

  constructor() {
    this.store = new NotebookStore(new IpcFileSystemAdapter(), "Notebooks");
  }

  // ------------------------------------------------------------------ DOM

  private buildDom(): void {
    const root = document.getElementById("app");
    if (!root) throw new Error("Missing #app root element");

    const changeFolderBtn = h("button", {}, "Change folder…");
    changeFolderBtn.addEventListener("click", () => void this.changeDataFolder());
    const newNotebookBtn = h("button", {}, "New notebook");
    newNotebookBtn.addEventListener("click", () => this.showCreatePanel(true));
    const importBtn = h("button", {}, "Import PDF…");
    importBtn.addEventListener("click", () => void this.importPdf());

    this.dataRootLabel = h("span", { class: "data-root", title: "" }, "");
    const topbar = h(
      "header",
      { class: "topbar" },
      h(
        "div",
        { class: "brand" },
        "LibreNotes",
        h("span", { class: "brand-sub" }, isCapacitorNative() ? "Standalone · Android" : "Standalone · Linux"),
      ),
      this.dataRootLabel,
      changeFolderBtn,
      newNotebookBtn,
      importBtn,
    );

    // Library sidebar
    const refreshBtn = h("button", { title: "Refresh library" }, "⟳");
    refreshBtn.addEventListener("click", () => void this.refreshLibrary());
    this.searchInput = h("input", {
      class: "library-search",
      type: "search",
      placeholder: "Search notebooks…",
      "aria-label": "Search notebooks",
    }) as HTMLInputElement;
    this.searchInput.addEventListener("input", () => this.renderLibrary());
    this.listEl = h("div", { class: "notebook-list" });
    const library = h(
      "aside",
      { class: "library" },
      h("div", { class: "library-head" }, h("h2", {}, "Notebooks"), refreshBtn),
      this.searchInput,
      this.listEl,
    );

    // Create panel
    this.createTitle = h("input", { type: "text", placeholder: "Notebook title" }) as HTMLInputElement;
    this.createTemplate = h("select", { "aria-label": "Paper template" }) as HTMLSelectElement;
    for (const t of TEMPLATE_CATALOG) {
      if (t.kind === "cover" || t.kind === "pdf") continue;
      this.createTemplate.appendChild(h("option", { value: t.kind }, t.name));
    }
    this.createTemplate.value = "ruled-college";
    this.createSize = h("select", { "aria-label": "Page size" }) as HTMLSelectElement;
    for (const key of Object.keys(STANDARD_PAGE_SIZES)) {
      if (key === "infinite") continue;
      this.createSize.appendChild(h("option", { value: key }, key.toUpperCase()));
    }
    this.createSize.value = "a4";
    this.createOrientation = h("select", { "aria-label": "Orientation" }) as HTMLSelectElement;
    this.createOrientation.appendChild(h("option", { value: "portrait" }, "Portrait"));
    this.createOrientation.appendChild(h("option", { value: "landscape" }, "Landscape"));
    const createBtn = h("button", {}, "Create notebook");
    createBtn.addEventListener("click", () => void this.createNotebookFromPanel());
    const cancelBtn = h("button", {}, "Cancel");
    cancelBtn.addEventListener("click", () => this.showCreatePanel(false));
    this.createTitle.addEventListener("keydown", (e) => {
      if (e.key === "Enter") void this.createNotebookFromPanel();
    });
    this.createPanel = h(
      "div",
      { class: "create-panel hidden" },
      h("h3", {}, "New notebook"),
      h(
        "div",
        { class: "create-row" },
        this.createTitle,
        h("label", {}, "Paper"),
        this.createTemplate,
        h("label", {}, "Size"),
        this.createSize,
        h("label", {}, "Orientation"),
        this.createOrientation,
        createBtn,
        cancelBtn,
      ),
      h(
        "div",
        { class: "create-note" },
        "Files are written in the open LibreNotes format — the same notebook opens in the Obsidian plugin.",
      ),
    );

    // Toolbars
    const makeToolButton = (tool: Tool, label: string, title: string): HTMLButtonElement => {
      const btn = h("button", { title }, label) as HTMLButtonElement;
      btn.addEventListener("click", () => this.setTool(tool));
      this.toolButtons.set(tool, btn);
      return btn;
    };

    this.brushSelect = h("select", { "aria-label": "Brush", title: "Brush" }) as HTMLSelectElement;
    for (const b of BRUSH_OPTIONS) {
      this.brushSelect.appendChild(h("option", { value: b.value }, b.label));
    }
    this.brushSelect.addEventListener("change", () => this.syncToolFromBrush());

    this.colorInput = h("input", { type: "color", title: "Ink color", value: "#1a1d24" }) as HTMLInputElement;
    this.colorInput.addEventListener("input", () => this.syncSwatches());
    const swatchRow = h("div", { class: "tool-group" });
    for (const color of COLOR_SWATCHES) {
      const sw = h("button", { class: "swatch", title: color }) as HTMLButtonElement;
      sw.style.background = color;
      sw.addEventListener("click", () => {
        this.colorInput.value = color;
        this.syncSwatches();
      });
      this.swatchButtons.push(sw);
      swatchRow.appendChild(sw);
    }

    this.widthInput = h("input", {
      type: "range",
      min: "1",
      max: "14",
      step: "0.5",
      value: "2.5",
      title: "Pen width (also scales the eraser)",
      "aria-label": "Pen width",
    }) as HTMLInputElement;
    this.widthLabel = h("span", {}, "2.5pt");
    this.widthInput.addEventListener("input", () => {
      this.widthLabel.textContent = `${Number(this.widthInput.value).toFixed(1)}pt`;
    });

    const toolGroup = h(
      "div",
      { class: "tool-group" },
      makeToolButton("pen", "✎ Pen", "Pen (B)"),
      makeToolButton("eraser", "⌫ Eraser", "Eraser (E)"),
      makeToolButton("pan", "✋ Pan", "Pan canvas (H) — or hold Space / middle mouse"),
    );

    this.undoBtn = h("button", { title: "Undo (Ctrl+Z)" }, "↶ Undo") as HTMLButtonElement;
    this.redoBtn = h("button", { title: "Redo (Ctrl+Shift+Z)" }, "↷ Redo") as HTMLButtonElement;
    this.undoBtn.addEventListener("click", () => this.undo());
    this.redoBtn.addEventListener("click", () => this.redo());

    this.prevPageBtn = h("button", { title: "Previous page (PageUp)" }, "◀") as HTMLButtonElement;
    this.nextPageBtn = h("button", { title: "Next page (PageDown)" }, "▶") as HTMLButtonElement;
    this.prevPageBtn.addEventListener("click", () => void this.gotoPage(this.pageIndex - 1));
    this.nextPageBtn.addEventListener("click", () => void this.gotoPage(this.pageIndex + 1));
    this.pageLabelEl = h("span", { class: "page-label" }, "—");
    this.addPageBtn = h("button", { title: "Add a page at the end" }, "+ Page") as HTMLButtonElement;
    this.addPageBtn.addEventListener("click", () => void this.addPage());
    this.deletePageBtn = h("button", { title: "Move this page to trash (recoverable)" }, "🗑 Page") as HTMLButtonElement;
    this.deletePageBtn.addEventListener("click", () => void this.deleteCurrentPage());

    const zoomOutBtn = h("button", { title: "Zoom out (Ctrl+-)" }, "−");
    const zoomInBtn = h("button", { title: "Zoom in (Ctrl+=)" }, "+");
    zoomOutBtn.addEventListener("click", () => this.zoomBy(1 / 1.25));
    zoomInBtn.addEventListener("click", () => this.zoomBy(1.25));
    this.zoomLabelEl = h("span", { class: "zoom-label" }, "100%");
    const fitBtn = h("button", { title: "Fit page (Ctrl+0)" }, "Fit");
    fitBtn.addEventListener("click", () => this.fitCurrentPage());

    this.clearPageBtn = h("button", { title: "Remove all strokes from this page" }, "Clear page") as HTMLButtonElement;
    this.clearPageBtn.addEventListener("click", () => this.clearCurrentPage());
    this.exportBtn = h("button", { title: "Export this page as PNG (Ctrl+E)" }, "Export PNG") as HTMLButtonElement;
    this.exportBtn.addEventListener("click", () => void this.exportCurrentPagePng());

    this.saveStatusEl = h("span", { class: "save-status" }, "");

    const toolbar = h(
      "div",
      { class: "toolbar" },
      toolGroup,
      h("span", { class: "sep" }),
      this.brushSelect,
      swatchRow,
      this.colorInput,
      this.widthInput,
      this.widthLabel,
      h("span", { class: "sep" }),
      this.undoBtn,
      this.redoBtn,
      h("span", { class: "sep" }),
      this.prevPageBtn,
      this.pageLabelEl,
      this.nextPageBtn,
      this.addPageBtn,
      this.deletePageBtn,
      h("span", { class: "sep" }),
      zoomOutBtn,
      this.zoomLabelEl,
      zoomInBtn,
      fitBtn,
      h("span", { class: "sep" }),
      this.clearPageBtn,
      this.exportBtn,
      this.saveStatusEl,
    );

    // Canvas
    this.canvas = h("canvas", { tabindex: "0", "aria-label": "Notebook canvas" }) as HTMLCanvasElement;
    this.canvasWrap = h("div", { class: "canvas-wrap tool-pen" }, this.canvas);
    this.importOverlay = h("div", { class: "import-overlay hidden" }, "Importing PDF…");
    this.canvasWrap.appendChild(this.importOverlay);

    this.statusEl = h("div", { class: "status-bar" }, "Ready");
    const workspace = h(
      "main",
      { class: "workspace" },
      this.createPanel,
      toolbar,
      this.canvasWrap,
      this.statusEl,
    );

    root.replaceChildren(topbar, h("div", { class: "layout" }, library, workspace));

    this.setTool("pen");
    this.syncSwatches();
    this.attachCanvasEvents();
    this.attachKeyboard();
  }

  // -------------------------------------------------------------- library

  private async refreshLibrary(): Promise<void> {
    try {
      this.handles = await this.store.listNotebooks();
      this.handles.sort((a, b) => b.metadata.updatedAt - a.metadata.updatedAt);
    } catch (err) {
      this.handles = [];
      this.setStatus(`Could not read notebooks: ${errText(err)}`, true);
    }
    this.renderLibrary();
  }

  private renderLibrary(): void {
    const query = this.searchInput.value.trim().toLowerCase();
    const list = this.listEl;
    list.replaceChildren();
    const visible = this.handles.filter(
      (handle) =>
        !query ||
        handle.metadata.title.toLowerCase().includes(query) ||
        handle.metadata.tags.some((t) => t.toLowerCase().includes(query)),
    );
    if (visible.length === 0) {
      list.appendChild(
        h(
          "div",
          { class: "library-empty" },
          this.handles.length === 0
            ? "No notebooks yet. Create one, import a PDF, or point “Change folder…” at an Obsidian vault."
            : "No notebooks match your search.",
        ),
      );
      return;
    }
    for (const handle of visible) {
      const meta = handle.metadata;
      const pages = `${meta.pageOrder.length} page${meta.pageOrder.length === 1 ? "" : "s"}`;
      const when = new Date(meta.updatedAt || meta.createdAt).toLocaleDateString();
      const folder = meta.folder ? `${meta.folder} · ` : "";
      const tags = meta.tags.length > 0 ? ` · ${meta.tags.map((t) => `#${t}`).join(" ")}` : "";
      const item = h(
        "button",
        { class: `nb-item${this.loaded?.handle.dirPath === handle.dirPath ? " active" : ""}` },
        h("span", { class: "nb-title" }, meta.title),
        h("span", { class: "nb-meta" }, `${folder}${pages} · ${when}${tags}`),
      );
      item.addEventListener("click", () => void this.openNotebook(handle.dirPath));
      list.appendChild(item);
    }
  }

  // ----------------------------------------------------------- notebook IO

  private async openNotebook(dirPath: string): Promise<void> {
    if (this.loaded && this.loaded.handle.dirPath === dirPath) return;
    await this.saveNow();
    try {
      this.loaded = await this.store.loadNotebook(dirPath);
    } catch (err) {
      this.setStatus(`Could not open notebook: ${errText(err)}`, true);
      return;
    }
    this.imageCache.clear();
    this.pdfBgCache.clear();
    this.pdfBgPending.clear();
    this.pdfBytesCache.clear();
    this.undoStack = [];
    this.redoStack = [];
    this.dirty = false;

    const lastId = this.loaded.handle.metadata.lastPageId;
    const idx = lastId ? this.loaded.pages.findIndex((p) => p.id === lastId) : 0;
    this.pageIndex = idx >= 0 ? idx : 0;

    const meta = this.loaded.handle.metadata;
    meta.lastOpenedAt = Date.now();
    meta.lastPageId = this.currentPage()?.id ?? meta.lastPageId;
    await this.store.saveMetadata(dirPath, meta).catch(() => undefined);

    this.hasFitted = false;
    this.updatePageUi();
    this.updateUndoButtons();
    const warnings = this.loaded.warnings.length;
    this.setStatus(
      warnings > 0
        ? `Opened “${meta.title}” (${warnings} recovery warning${warnings === 1 ? "" : "s"} — see .history/.recovery in the notebook folder)`
        : `Opened “${meta.title}”`,
    );
    void this.ensurePageAssets(this.currentPage());
    this.fitCurrentPage();
    this.renderLibrary();
  }

  private currentPage(): PageData | null {
    return this.loaded?.pages[this.pageIndex] ?? null;
  }

  private async gotoPage(index: number): Promise<void> {
    if (!this.loaded) return;
    const clamped = Math.max(0, Math.min(this.loaded.pages.length - 1, index));
    if (clamped === this.pageIndex) return;
    await this.saveNow();
    this.pageIndex = clamped;
    this.undoStack = [];
    this.redoStack = [];
    this.updatePageUi();
    this.updateUndoButtons();
    void this.ensurePageAssets(this.currentPage());
    this.fitCurrentPage();
  }

  private async addPage(): Promise<void> {
    if (!this.loaded) return;
    await this.saveNow();
    try {
      await this.store.addPage(this.loaded.handle, this.loaded.pages, {});
    } catch (err) {
      this.setStatus(`Could not add page: ${errText(err)}`, true);
      return;
    }
    this.pageIndex = this.loaded.pages.length - 1;
    this.updatePageUi();
    this.fitCurrentPage();
    this.setStatus(`Added page ${this.pageIndex + 1} of ${this.loaded.pages.length}`);
  }

  private async deleteCurrentPage(): Promise<void> {
    const page = this.currentPage();
    if (!this.loaded || !page) return;
    if (this.loaded.pages.length <= 1) {
      this.setStatus("A notebook keeps at least one page.", true);
      return;
    }
    await this.saveNow();
    try {
      await this.store.trashPage(this.loaded.handle, this.loaded.pages, page.id);
    } catch (err) {
      this.setStatus(`Could not delete page: ${errText(err)}`, true);
      return;
    }
    this.pageIndex = Math.min(this.pageIndex, this.loaded.pages.length - 1);
    this.undoStack = [];
    this.redoStack = [];
    this.updatePageUi();
    this.updateUndoButtons();
    this.fitCurrentPage();
    this.setStatus("Page moved to trash (recoverable from the notebook's .trash folder).");
  }

  private updatePageUi(): void {
    const has = Boolean(this.loaded);
    const page = this.currentPage();
    this.pageLabelEl.textContent = has && page ? `Page ${this.pageIndex + 1} / ${this.loaded?.pages.length}` : "—";
    this.prevPageBtn.disabled = !has || this.pageIndex <= 0;
    this.nextPageBtn.disabled = !has || !this.loaded || this.pageIndex >= this.loaded.pages.length - 1;
    this.addPageBtn.disabled = !has;
    this.deletePageBtn.disabled = !has || (this.loaded?.pages.length ?? 0) <= 1;
    this.clearPageBtn.disabled = !has || !page || page.strokes.length === 0;
    this.exportBtn.disabled = !has || !page;
    this.updateUndoButtons();
  }

  private updateUndoButtons(): void {
    this.undoBtn.disabled = this.undoStack.length === 0;
    this.redoBtn.disabled = this.redoStack.length === 0;
  }

  // ------------------------------------------------------------ create/import

  private showCreatePanel(show: boolean): void {
    this.createPanel.classList.toggle("hidden", !show);
    if (show) this.createTitle.focus();
  }

  private async createNotebookFromPanel(): Promise<void> {
    const title = this.createTitle.value.trim();
    if (!title) {
      this.setStatus("Give the notebook a title first.", true);
      this.createTitle.focus();
      return;
    }
    const kind = this.createTemplate.value as TemplateKind;
    const pageSize = this.createSize.value as PageSizePreset;
    const orientation = this.createOrientation.value as PageOrientation;
    try {
      const created = await this.store.createNotebook({
        title,
        pageSize,
        orientation,
        template: { kind, paperTint: "cream" },
      });
      this.createTitle.value = "";
      this.showCreatePanel(false);
      await this.refreshLibrary();
      await this.openNotebook(created.handle.dirPath);
      this.setStatus(`Created “${created.handle.metadata.title}”`);
    } catch (err) {
      this.setStatus(`Could not create notebook: ${errText(err)}`, true);
    }
  }

  private async importPdf(): Promise<void> {
    const picked = await window.librenotes.pickPdf().catch((err: unknown) => {
      this.setStatus(`Could not open the file picker: ${errText(err)}`, true);
      return null;
    });
    if (!picked || picked.bytes.length === 0) return;
    this.importOverlay.classList.remove("hidden");
    try {
      const imported = await this.pdfImporter.importPdfAsNewNotebook(
        this.store,
        picked.bytes,
        picked.name,
      );
      await this.refreshLibrary();
      await this.openNotebook(imported.handle.dirPath);
      this.setStatus(`Imported “${picked.name}” as “${imported.handle.metadata.title}”`);
    } catch (err) {
      this.setStatus(`PDF import failed: ${errText(err)}`, true);
    } finally {
      this.importOverlay.classList.add("hidden");
    }
  }

  private async changeDataFolder(): Promise<void> {
    const root = await window.librenotes.pickDataRoot().catch((err: unknown) => {
      this.setStatus(`Could not open the folder picker: ${errText(err)}`, true);
      return null;
    });
    if (!root) return;
    await this.saveNow();
    this.loaded = null;
    this.dataRootLabel.textContent = root;
    this.dataRootLabel.title = root;
    this.updatePageUi();
    this.render();
    await this.refreshLibrary();
    this.setStatus(`Data folder: ${root} — notebooks are read from its Notebooks/ folder.`);
    const first = this.handles[0];
    if (first) await this.openNotebook(first.dirPath);
  }

  // ------------------------------------------------------------------ tools

  private setTool(tool: Tool): void {
    this.tool = tool;
    for (const [name, btn] of this.toolButtons) {
      btn.classList.toggle("active", name === tool);
    }
    this.canvasWrap.classList.remove("tool-pen", "tool-eraser", "tool-pan");
    this.canvasWrap.classList.add(`tool-${tool}`);
    const drawingControls: HTMLElement[] = [this.brushSelect, this.colorInput, this.widthInput];
    for (const control of drawingControls) {
      (control as HTMLSelectElement).disabled = tool !== "pen";
    }
    for (const sw of this.swatchButtons) {
      (sw as HTMLButtonElement).disabled = tool !== "pen";
    }
  }

  private syncToolFromBrush(): void {
    // Picking a brush in the dropdown implies the pen tool.
    if (this.tool !== "pen") this.setTool("pen");
  }

  private syncSwatches(): void {
    const value = this.colorInput.value.toLowerCase();
    for (let i = 0; i < this.swatchButtons.length; i++) {
      this.swatchButtons[i].classList.toggle(
        "active",
        COLOR_SWATCHES[i].toLowerCase() === value,
      );
    }
  }

  private currentStyle(): StrokeStyle {
    const brush = this.brushSelect.value as BrushType;
    const base =
      DEFAULT_SETTINGS.penPresets.find((p) => p.style.brush === brush)?.style ??
      DEFAULT_SETTINGS.penPresets[0].style;
    let width = Number(this.widthInput.value);
    if (brush.startsWith("highlighter")) {
      width = Math.min(42, Math.max(9, width * 4));
    }
    return { ...base, brush, color: this.colorInput.value, width };
  }

  private eraserRadius(): number {
    return 6 + Number(this.widthInput.value) * 2;
  }

  // -------------------------------------------------------------- undo/redo

  private pushUndoSnapshot(): void {
    const page = this.currentPage();
    if (!page) return;
    this.undoStack.push(structuredClone(page.strokes));
    if (this.undoStack.length > 50) this.undoStack.shift();
    this.redoStack = [];
    this.updateUndoButtons();
  }

  private undo(): void {
    const page = this.currentPage();
    const previous = this.undoStack.pop();
    if (!page || !previous) return;
    this.redoStack.push(structuredClone(page.strokes));
    page.strokes = previous;
    this.markDirty();
    this.render();
    this.updatePageUi();
  }

  private redo(): void {
    const page = this.currentPage();
    const next = this.redoStack.pop();
    if (!page || !next) return;
    this.undoStack.push(structuredClone(page.strokes));
    page.strokes = next;
    this.markDirty();
    this.render();
    this.updatePageUi();
  }

  private clearCurrentPage(): void {
    const page = this.currentPage();
    if (!page || page.strokes.length === 0) return;
    this.pushUndoSnapshot();
    page.strokes = [];
    this.markDirty();
    this.render();
    this.updatePageUi();
  }

  // ------------------------------------------------------------------- save

  private markDirty(): void {
    this.dirty = true;
    this.saveStatusEl.textContent = "Unsaved changes";
    if (this.saveTimer !== null) window.clearTimeout(this.saveTimer);
    this.saveTimer = window.setTimeout(() => {
      this.saveTimer = null;
      void this.saveNow();
    }, 900);
  }

  private async saveNow(): Promise<void> {
    if (this.saveTimer !== null) {
      window.clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    const page = this.currentPage();
    if (!this.loaded || !page || !this.dirty) return;
    this.saveStatusEl.textContent = "Saving…";
    try {
      await this.store.savePage(this.loaded.handle, page, this.loaded.pages, this.loaded.index);
      this.dirty = false;
      const time = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      this.saveStatusEl.textContent = `Saved ${time}`;
    } catch (err) {
      this.saveStatusEl.textContent = "Save failed";
      this.setStatus(`Save failed: ${errText(err)}`, true);
    }
  }

  // ----------------------------------------------------------------- assets

  private async ensurePageAssets(page: PageData | null): Promise<void> {
    if (!page || !this.loaded) return;
    for (const el of page.elements) {
      if (el.type === "sticker" && el.svgData) {
        const key = `sticker:${el.id}`;
        if (!this.imageCache.has(key) && typeof Image !== "undefined") {
          const img = new Image();
          img.onload = () => this.render();
          img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(el.svgData)}`;
          this.imageCache.set(key, img);
        }
      } else if (el.type === "image" && !this.imageCache.has(el.src)) {
        try {
          const full = joinVaultPath(this.loaded.handle.dirPath, el.src);
          const adapter = new IpcFileSystemAdapter();
          if (await adapter.exists(full)) {
            const bytes = await adapter.readBinary(full);
            const url = URL.createObjectURL(new Blob([bytes.slice().buffer]));
            const img = new Image();
            img.onload = () => this.render();
            img.src = url;
            this.imageCache.set(el.src, img);
          }
        } catch {
          // Unreadable attachment: the element simply renders blank.
        }
      }
    }
    if (page.pdfBackground) {
      void this.ensurePdfBackground(page);
    }
  }

  private async getPdfBytes(pdfPath: string): Promise<Uint8Array> {
    const cached = this.pdfBytesCache.get(pdfPath);
    if (cached) return cached;
    if (!this.loaded) throw new Error("No notebook open");
    const full = joinVaultPath(this.loaded.handle.dirPath, pdfPath);
    const bytes = await new IpcFileSystemAdapter().readBinary(full);
    this.pdfBytesCache.set(pdfPath, bytes);
    return bytes;
  }

  private async ensurePdfBackground(page: PageData): Promise<HTMLCanvasElement | null> {
    const ref = page.pdfBackground;
    if (!ref) return null;
    const cached = this.pdfBgCache.get(page.id);
    if (cached) return cached;
    const pending = this.pdfBgPending.get(page.id);
    if (pending) return pending;

    const task = (async (): Promise<HTMLCanvasElement | null> => {
      try {
        const bytes = await this.getPdfBytes(ref.pdfPath);
        const rendered = await this.pdfImporter.renderPdfPageToCanvas(
          bytes,
          ref.pdfPageNumber,
          2.0,
          ref.pdfPath,
        );
        const canvas = rendered ?? this.makePdfPlaceholder(page);
        this.pdfBgCache.set(page.id, canvas);
        if (this.currentPage()?.id === page.id) this.render();
        return canvas;
      } catch {
        const canvas = this.makePdfPlaceholder(page);
        this.pdfBgCache.set(page.id, canvas);
        if (this.currentPage()?.id === page.id) this.render();
        return canvas;
      } finally {
        this.pdfBgPending.delete(page.id);
      }
    })();
    this.pdfBgPending.set(page.id, task);
    return task;
  }

  private makePdfPlaceholder(page: PageData): HTMLCanvasElement {
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(page.width));
    canvas.height = Math.max(1, Math.round(page.height));
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "#cbd5e1";
      ctx.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
      ctx.fillStyle = "#64748b";
      ctx.font = `${Math.max(14, page.width * 0.03)}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText(
        `PDF page ${page.pdfBackground?.pdfPageNumber ?? page.pageNumber}`,
        canvas.width / 2,
        canvas.height / 2,
      );
      ctx.font = `${Math.max(11, page.width * 0.02)}px system-ui, sans-serif`;
      ctx.fillText("(preview unavailable — ink is saved on this page)", canvas.width / 2, canvas.height / 2 + 24);
    }
    return canvas;
  }

  // ----------------------------------------------------------------- canvas

  private resizeCanvas(): void {
    const rect = this.canvasWrap.getBoundingClientRect();
    this.cssW = Math.max(50, rect.width);
    this.cssH = Math.max(50, rect.height);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.round(this.cssW * dpr);
    this.canvas.height = Math.round(this.cssH * dpr);
    this.canvas.style.width = `${this.cssW}px`;
    this.canvas.style.height = `${this.cssH}px`;
    if (this.loaded && !this.hasFitted) {
      this.fitCurrentPage();
    } else {
      this.render();
    }
  }

  private fitCurrentPage(): void {
    const page = this.currentPage();
    if (!page || this.cssW === 0) return;
    this.viewport.fitToPage(page.width, page.height, this.cssW, this.cssH, 36);
    this.hasFitted = true;
    this.updateZoomLabel();
    this.render();
  }

  private updateZoomLabel(): void {
    this.zoomLabelEl.textContent = `${Math.round(this.viewport.zoom * 100)}%`;
  }

  private zoomBy(factor: number): void {
    this.viewport.zoomByFactor(factor, this.cssW / 2, this.cssH / 2);
    this.updateZoomLabel();
    this.render();
  }

  private render(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx || this.cssW === 0) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#454b57";
    ctx.fillRect(0, 0, this.cssW, this.cssH);

    const page = this.currentPage();
    if (!page) {
      ctx.fillStyle = "#c7cdd9";
      ctx.font = "15px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Open or create a notebook to start writing.", this.cssW / 2, this.cssH / 2);
      return;
    }

    ctx.setTransform(
      dpr * this.viewport.zoom,
      0,
      0,
      dpr * this.viewport.zoom,
      dpr * this.viewport.offsetX,
      dpr * this.viewport.offsetY,
    );
    const bounds = this.viewport.getVisibleWorldBounds(this.cssW, this.cssH, 64);
    this.pageRenderer.renderPage(ctx, page, bounds, {
      activeStroke: this.strokeEngine.getActiveStroke(),
      pdfBackgroundImage: this.pdfBgCache.get(page.id) ?? null,
      imageCache: this.imageCache,
    });
  }

  private screenPos(e: PointerEvent | WheelEvent): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  private pointerKind(e: PointerEvent): PointerInputKind {
    return e.pointerType === "pen" ? "pen" : e.pointerType === "touch" ? "touch" : "mouse";
  }

  private attachCanvasEvents(): void {
    new ResizeObserver(() => this.resizeCanvas()).observe(this.canvasWrap);

    this.canvas.addEventListener("pointerdown", (e) => this.onPointerDown(e));
    this.canvas.addEventListener("pointermove", (e) => this.onPointerMove(e));
    const release = (e: PointerEvent): void => this.onPointerUp(e);
    this.canvas.addEventListener("pointerup", release);
    this.canvas.addEventListener("pointercancel", release);
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const pos = this.screenPos(e);
        if (e.ctrlKey || e.metaKey) {
          this.viewport.zoomByFactor(Math.exp(-e.deltaY * 0.0015), pos.x, pos.y);
          this.updateZoomLabel();
        } else {
          this.viewport.panBy(e.shiftKey ? -e.deltaY : -e.deltaX, e.shiftKey ? 0 : -e.deltaY);
        }
        this.render();
      },
      { passive: false },
    );
    this.canvas.addEventListener("contextmenu", (e) => e.preventDefault());
  }

  private onPointerDown(e: PointerEvent): void {
    this.canvas.focus();
    try {
      this.canvas.setPointerCapture(e.pointerId);
    } catch {
      // Capture is best-effort.
    }
    const pos = this.screenPos(e);
    this.pointers.set(e.pointerId, { x: pos.x, y: pos.y, type: e.pointerType });

    // Palm guard: while a pen stroke is active, ignore every other pointer.
    if (this.drawing && this.activePointerId !== e.pointerId) return;

    // Two-finger pinch (touch only): zoom around the midpoint; pan follows it.
    if (this.pointers.size === 2 && [...this.pointers.values()].every((p) => p.type === "touch")) {
      if (this.drawing) {
        this.strokeEngine.cancelStroke();
        this.drawing = false;
      }
      const [a, b] = [...this.pointers.values()];
      this.pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      this.pinchMid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      this.gestureTool = "pan";
      return;
    }
    if (this.pointers.size > 1) return;

    const barrelEraser = (e.buttons & 32) !== 0; // Wacom/S Pen tail or barrel-as-eraser
    const wantsPan = this.tool === "pan" || this.spaceDown || e.button === 1;

    if (wantsPan && !barrelEraser) {
      this.panning = true;
      this.gestureTool = "pan";
      this.activePointerId = e.pointerId;
      this.lastScreen = pos;
      return;
    }

    const page = this.currentPage();
    if (!page) return;
    const world = this.viewport.screenToWorld(pos.x, pos.y);
    this.pushUndoSnapshot();
    this.gestureChanged = false;

    if (this.tool === "eraser" || barrelEraser) {
      this.erasing = true;
      this.gestureTool = "eraser";
      this.activePointerId = e.pointerId;
      this.lastWorld = world;
      this.applyErase(world, world);
      this.render();
      return;
    }

    if (e.pointerType === "mouse" && e.button !== 0) return;
    const twist = (e as PointerEvent & { twist?: number }).twist;
    this.strokeEngine.beginStroke(
      world.x,
      world.y,
      e.pressure,
      e.tiltX,
      e.tiltY,
      this.currentStyle(),
      this.pointerKind(e),
      twist !== undefined ? { twist } : {},
    );
    this.drawing = true;
    this.gestureTool = "pen";
    this.activePointerId = e.pointerId;
    this.lastWorld = world;
    this.render();
  }

  private onPointerMove(e: PointerEvent): void {
    const pos = this.screenPos(e);
    const tracked = this.pointers.get(e.pointerId);
    if (tracked) {
      tracked.x = pos.x;
      tracked.y = pos.y;
    }

    // Pinch zoom/pan.
    if (this.pointers.size === 2 && this.gestureTool === "pan") {
      const [a, b] = [...this.pointers.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      if (this.pinchDist > 0 && dist > 0) {
        this.viewport.zoomByFactor(dist / this.pinchDist, mid.x, mid.y);
        this.viewport.panBy(mid.x - this.pinchMid.x, mid.y - this.pinchMid.y);
        this.updateZoomLabel();
      }
      this.pinchDist = dist;
      this.pinchMid = mid;
      this.render();
      return;
    }

    if (this.panning && e.pointerId === this.activePointerId) {
      this.viewport.panBy(pos.x - this.lastScreen.x, pos.y - this.lastScreen.y);
      this.lastScreen = pos;
      this.render();
      return;
    }

    if (this.erasing && e.pointerId === this.activePointerId) {
      const coalesced = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
      const events = coalesced.length > 0 ? coalesced : [e];
      for (const ev of events) {
        const p = this.screenPos(ev);
        const world = this.viewport.screenToWorld(p.x, p.y);
        this.applyErase(this.lastWorld, world);
        this.lastWorld = world;
      }
      this.render();
      return;
    }

    if (this.drawing && e.pointerId === this.activePointerId) {
      const coalesced = typeof e.getCoalescedEvents === "function" ? e.getCoalescedEvents() : [];
      const events = coalesced.length > 0 ? coalesced : [e];
      for (const ev of events) {
        const p = this.screenPos(ev);
        const world = this.viewport.screenToWorld(p.x, p.y);
        this.strokeEngine.appendPoint(world.x, world.y, ev.pressure, ev.tiltX, ev.tiltY);
        this.lastWorld = world;
      }
      this.render();
    }
  }

  private onPointerUp(e: PointerEvent): void {
    this.pointers.delete(e.pointerId);
    if (e.pointerId !== this.activePointerId) {
      if (this.pointers.size === 0) this.gestureTool = null;
      return;
    }
    const page = this.currentPage();
    if (this.drawing && page) {
      const stroke = this.strokeEngine.endStroke();
      if (stroke && stroke.points.length > 0) {
        // A fresh snapshot was already pushed on pointerdown; if the stroke
        // turned out empty, drop that snapshot again.
        page.strokes.push(stroke);
        this.markDirty();
        this.updatePageUi();
      }
    }
    this.drawing = false;
    this.erasing = false;
    this.panning = false;
    this.activePointerId = null;
    this.gestureTool = null;
    this.render();
  }

  private applyErase(from: { x: number; y: number }, to: { x: number; y: number }): void {
    const page = this.currentPage();
    if (!page || page.strokes.length === 0) return;
    const result = this.eraser.eraseAlongSegment(
      page.strokes,
      from,
      to,
      this.eraserRadius(),
      "precision",
    );
    if (result.removedStrokeIds.length === 0) return;
    const removed = new Set(result.removedStrokeIds);
    page.strokes = page.strokes.filter((s) => !removed.has(s.id));
    page.strokes.push(...result.addedStrokes);
    this.gestureChanged = true;
    this.markDirty();
    this.updatePageUi();
  }

  // ---------------------------------------------------------------- export

  private async exportCurrentPagePng(): Promise<void> {
    const page = this.currentPage();
    if (!page || !this.loaded) return;
    const scale = 2;
    const offscreen = document.createElement("canvas");
    offscreen.width = Math.round(page.width * scale);
    offscreen.height = Math.round(page.height * scale);
    const ctx = offscreen.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    const bg = page.pdfBackground ? await this.ensurePdfBackground(page) : null;
    this.pageRenderer.renderPage(
      ctx,
      page,
      { minX: 0, minY: 0, maxX: page.width, maxY: page.height },
      { pdfBackgroundImage: bg, imageCache: this.imageCache },
    );
    const blob = await new Promise<Blob | null>((resolve) => offscreen.toBlob(resolve, "image/png"));
    if (!blob) {
      this.setStatus("PNG export failed while rendering.", true);
      return;
    }
    const safeTitle = this.loaded.handle.metadata.title.replace(/[^\w-]+/g, "-");
    const defaultName = `${safeTitle}-page-${this.pageIndex + 1}.png`;
    const saved = await window.librenotes.savePng(new Uint8Array(await blob.arrayBuffer()), defaultName);
    this.setStatus(saved ? `Exported PNG to ${saved}` : "PNG export cancelled.");
  }

  // -------------------------------------------------------------- keyboard

  private attachKeyboard(): void {
    window.addEventListener("keydown", (e) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLSelectElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable === true;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void this.saveNow();
        return;
      }
      if (typing) return;

      if (e.code === "Space" && e.target === this.canvas) {
        e.preventDefault();
        this.spaceDown = true;
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) this.redo();
        else this.undo();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        this.redo();
      } else if ((e.ctrlKey || e.metaKey) && (e.key === "=" || e.key === "+")) {
        e.preventDefault();
        this.zoomBy(1.25);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "-") {
        e.preventDefault();
        this.zoomBy(1 / 1.25);
      } else if ((e.ctrlKey || e.metaKey) && e.key === "0") {
        e.preventDefault();
        this.fitCurrentPage();
      } else if (e.key === "PageDown") {
        void this.gotoPage(this.pageIndex + 1);
      } else if (e.key === "PageUp") {
        void this.gotoPage(this.pageIndex - 1);
      } else if (e.key.toLowerCase() === "b") {
        this.setTool("pen");
      } else if (e.key.toLowerCase() === "e") {
        this.setTool("eraser");
      } else if (e.key.toLowerCase() === "h") {
        this.setTool("pan");
      }
    });
    window.addEventListener("keyup", (e) => {
      if (e.code === "Space") this.spaceDown = false;
    });
    window.addEventListener("beforeunload", () => {
      void this.saveNow();
    });
  }

  private handleMenu(action: MenuAction): void {
    switch (action) {
      case "change-folder":
        void this.changeDataFolder();
        break;
      case "new-notebook":
        this.showCreatePanel(true);
        break;
      case "import-pdf":
        void this.importPdf();
        break;
      case "save-page":
        void this.saveNow();
        break;
      case "export-png":
        void this.exportCurrentPagePng();
        break;
      case "undo":
        this.undo();
        break;
      case "redo":
        this.redo();
        break;
      case "zoom-in":
        this.zoomBy(1.25);
        break;
      case "zoom-out":
        this.zoomBy(1 / 1.25);
        break;
      case "zoom-fit":
        this.fitCurrentPage();
        break;
      case "prev-page":
        void this.gotoPage(this.pageIndex - 1);
        break;
      case "next-page":
        void this.gotoPage(this.pageIndex + 1);
        break;
      case "add-page":
        void this.addPage();
        break;
    }
  }

  // ------------------------------------------------------------------ misc

  private setStatus(message: string, isError = false): void {
    this.statusEl.textContent = message;
    this.statusEl.classList.toggle("error", isError);
  }

  async init(): Promise<void> {
    // Electron provides window.librenotes via preload; under Capacitor
    // (Android) install the equivalent bridge over app-private storage.
    await installAndroidBridgeIfNeeded().catch(() => undefined);
    if (!window.librenotes) {
      document.body.replaceChildren(
        h("div", { style: "padding:24px" }, "LibreNotes Standalone must run inside its Electron or Android app, not in a plain browser."),
      );
      return;
    }
    this.buildDom();
    window.librenotes.onMenu((action) => this.handleMenu(action));

    const state = await window.librenotes.getState();
    this.dataRootLabel.textContent = state.dataRoot;
    this.dataRootLabel.title = state.dataRoot;

    this.resizeCanvas();
    await this.refreshLibrary();
    const first = this.handles[0];
    if (first) {
      await this.openNotebook(first.dirPath);
    } else {
      this.setStatus("No notebooks yet — create one, import a PDF, or change the data folder to an Obsidian vault.");
      this.render();
    }
  }
}

function errText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

void new StandaloneApp()
  .init()
  .catch((err: unknown) => {
    document.body.replaceChildren(
      h("div", { style: "padding:24px" }, `Failed to start LibreNotes Standalone: ${errText(err)}`),
    );
  });

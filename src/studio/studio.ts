import { cloneAsset, cloneFrame, ensureFrameCount, frameCount, nearestPaletteIndex } from "../sprite/codec";
import { compositeFrame, frameForTag } from "../sprite/cache";
import { PRESET_PALETTES } from "../sprite/palettes";
import { exportPackJson, getAsset, getPack, importPackJson, replaceAsset, resetAsset } from "../sprite/store";
import { GRID_SIZES, PALETTE_SIZE, type AnimTag, type GridSize, type SpriteAsset } from "../sprite/types";

type Tool = "pencil" | "eraser" | "fill" | "pick" | "line" | "rect";

interface Point {
  x: number;
  y: number;
}

interface Snapshot {
  asset: SpriteAsset;
  frame: number;
  layer: number;
}

const TOOLS: Array<[Tool, string]> = [
  ["pencil", "Pencil"],
  ["eraser", "Eraser"],
  ["fill", "Fill"],
  ["pick", "Pick"],
  ["line", "Line"],
  ["rect", "Rect"],
];

export class SpriteStudio {
  root: HTMLElement;
  open = false;
  asset: SpriteAsset;
  frame = 0;
  layer = 0;
  color = 5;
  tool: Tool = "pencil";
  zoom = 12;
  panX = 0;
  panY = 0;
  grid = true;
  onion = true;
  mirror = false;
  previewZoom = 4;
  previewFlip = false;
  previewTime = 0;
  activeTag = "idle";
  undo: Snapshot[] = [];
  redo: Snapshot[] = [];
  drawing = false;
  panning = false;
  lastPan: Point | null = null;
  stroke: Point[] = [];
  shapeStart: Point | null = null;
  canvas!: HTMLCanvasElement;
  preview!: HTMLCanvasElement;
  fileImport!: HTMLInputElement;
  projectImport!: HTMLInputElement;
  imageImport!: HTMLInputElement;
  status!: HTMLElement;
  onClose: () => void;
  onApply: () => void;

  constructor(root: HTMLElement, onClose: () => void, onApply: () => void) {
    this.root = root;
    this.onClose = onClose;
    this.onApply = onApply;
    this.asset = cloneAsset(getAsset("vampire"));
    this.build();
    this.bindKeys();
    requestAnimationFrame((t) => this.tick(t));
  }

  show(assetId = this.asset.id): void {
    this.open = true;
    this.root.classList.add("open");
    this.loadAsset(assetId);
    this.resizeCanvas();
    this.fitZoom();
    this.renderAll();
  }

  hide(): void {
    this.open = false;
    this.root.classList.remove("open");
  }

  private build(): void {
    this.root.innerHTML = `
      <div class="studio-shell">
        <header class="studio-top">
          <strong>32-BIT SPRITE STUDIO</strong>
          <div class="studio-actions">
            <button type="button" data-act="apply">Apply & Play</button>
            <button type="button" data-act="reset">Reset to Default</button>
            <button type="button" data-act="export-sheet">Export Sheet</button>
            <button type="button" data-act="export-json">Export JSON</button>
            <button type="button" data-act="import-json">Import JSON</button>
            <button type="button" data-act="import-image">Import PNG/JPG</button>
            <button type="button" data-act="close">Back to Game</button>
          </div>
        </header>
        <div class="studio-body">
          <aside class="studio-roster" id="studio-roster"></aside>
          <section class="studio-stage">
            <div class="studio-toolbar" id="studio-tools"></div>
            <div class="studio-canvas-wrap" id="studio-canvas-wrap">
              <canvas id="studio-canvas"></canvas>
            </div>
            <div class="studio-timeline" id="studio-timeline"></div>
          </section>
          <aside class="studio-side">
            <div id="studio-palette"></div>
            <div id="studio-layers"></div>
            <div id="studio-tags"></div>
            <div class="studio-preview-box">
              <div class="studio-label">Live Preview</div>
              <canvas id="studio-preview" width="192" height="192"></canvas>
              <div class="studio-row">
                <button type="button" data-act="pz1">1x</button>
                <button type="button" data-act="pz2">2x</button>
                <button type="button" data-act="pz4">4x</button>
                <button type="button" data-act="flip">Flip X</button>
              </div>
            </div>
            <p class="studio-status" id="studio-status"></p>
          </aside>
        </div>
      </div>
      <input id="studio-image-file" type="file" accept="image/png,image/jpeg" hidden />
      <input id="studio-json-file" type="file" accept="application/json,.json" hidden />
    `;
    this.canvas = this.root.querySelector("#studio-canvas") as HTMLCanvasElement;
    this.preview = this.root.querySelector("#studio-preview") as HTMLCanvasElement;
    this.imageImport = this.root.querySelector("#studio-image-file") as HTMLInputElement;
    this.projectImport = this.root.querySelector("#studio-json-file") as HTMLInputElement;
    this.status = this.root.querySelector("#studio-status") as HTMLElement;
    this.bindUi();
  }

  private bindUi(): void {
    this.root.addEventListener("click", (event) => {
      const btn = (event.target as HTMLElement).closest("button");
      if (!btn) return;
      const act = btn.getAttribute("data-act");
      const id = btn.getAttribute("data-id");
      if (id) this.loadAsset(id);
      if (act) this.handleAction(act, btn);
    });
    this.canvas.addEventListener("pointerdown", (e) => this.pointerDown(e));
    this.canvas.addEventListener("pointermove", (e) => this.pointerMove(e));
    window.addEventListener("pointerup", () => this.pointerUp());
    this.canvas.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.zoom = Math.max(2, Math.min(28, this.zoom + (e.deltaY < 0 ? 1 : -1)));
      this.resizeCanvas();
      this.drawCanvas();
    }, { passive: false });
    this.imageImport.addEventListener("change", () => this.importImage());
    this.projectImport.addEventListener("change", () => this.importProject());
    window.addEventListener("resize", () => {
      if (this.open) {
        this.resizeCanvas();
        this.drawCanvas();
      }
    });
  }

  private bindKeys(): void {
    window.addEventListener("keydown", (e) => {
      if (!this.open) return;
      const key = e.key.toLowerCase();
      if ((e.ctrlKey || e.metaKey) && key === "z") {
        e.preventDefault();
        if (e.shiftKey) this.redoOnce();
        else this.undoOnce();
      }
      if ((e.ctrlKey || e.metaKey) && key === "y") {
        e.preventDefault();
        this.redoOnce();
      }
    });
  }

  private handleAction(act: string, btn: HTMLButtonElement): void {
    if (act === "close") {
      this.hide();
      this.onClose();
    } else if (act === "apply") {
      replaceAsset(this.asset);
      this.say("Applied to Bite Night");
      this.hide();
      this.onApply();
    } else if (act === "reset") {
      this.asset = resetAsset(this.asset.id);
      this.frame = 0;
      this.layer = 0;
      this.clearHistory();
      this.renderAll();
      this.say("Reset to default sprite");
    } else if (act === "export-sheet") this.exportSheet();
    else if (act === "export-json") this.download("fright-club-sprites.json", exportPackJson(), "application/json");
    else if (act === "import-json") this.projectImport.click();
    else if (act === "import-image") this.imageImport.click();
    else if (act === "grid") {
      this.grid = !this.grid;
      this.drawCanvas();
    } else if (act === "onion") {
      this.onion = !this.onion;
      this.drawCanvas();
    } else if (act === "mirror") this.mirror = !this.mirror;
    else if (act === "zoom-in") {
      this.zoom = Math.min(28, this.zoom + 2);
      this.resizeCanvas();
      this.drawCanvas();
    } else if (act === "zoom-out") {
      this.zoom = Math.max(2, this.zoom - 2);
      this.resizeCanvas();
      this.drawCanvas();
    } else if (act.startsWith("tool-")) this.tool = act.slice(5) as Tool;
    else if (act === "nudge-up") this.nudge(0, -1);
    else if (act === "nudge-down") this.nudge(0, 1);
    else if (act === "nudge-left") this.nudge(-1, 0);
    else if (act === "nudge-right") this.nudge(1, 0);
    else if (act === "add-frame") this.addFrame(false);
    else if (act === "dup-frame") this.addFrame(true);
    else if (act === "del-frame") this.deleteFrame();
    else if (act === "frame-left") this.reorderFrame(-1);
    else if (act === "frame-right") this.reorderFrame(1);
    else if (act === "add-layer") this.addLayer();
    else if (act === "merge-layer") this.mergeDown();
    else if (act === "layer-up") this.reorderLayer(-1);
    else if (act === "layer-down") this.reorderLayer(1);
    else if (act === "toggle-layer") this.toggleLayer();
    else if (act === "rename-layer") this.renameLayer();
    else if (act === "pz1") this.previewZoom = 1;
    else if (act === "pz2") this.previewZoom = 2;
    else if (act === "pz4") this.previewZoom = 4;
    else if (act === "flip") this.previewFlip = !this.previewFlip;
    else if (act === "size") this.resizeGrid(Number(btn.getAttribute("data-size")) as GridSize);
    else if (act === "preset") this.applyPreset(btn.getAttribute("data-preset") || "");
    else if (act === "swatch") {
      this.color = Number(btn.getAttribute("data-index") || 1);
      this.renderPalette();
    } else if (act === "tag") {
      this.activeTag = btn.getAttribute("data-tag") || "idle";
      this.renderTags();
    } else if (act === "tag-apply") this.applyTagRange();
    else if (act === "frame") {
      this.frame = Number(btn.getAttribute("data-frame") || 0);
      this.renderTimeline();
      this.drawCanvas();
    }
    this.renderToolbar();
  }

  private loadAsset(id: string): void {
    this.asset = cloneAsset(getAsset(id));
    this.frame = 0;
    this.layer = 0;
    this.activeTag = this.asset.tags[0]?.name ?? "idle";
    this.color = Math.min(this.color, Math.max(1, this.asset.palette.length - 1));
    this.fitZoom();
    this.clearHistory();
    this.resizeCanvas();
    this.renderAll();
  }

  private fitZoom(): void {
    const span = Math.max(this.asset.gridWidth, this.asset.gridHeight);
    const wrap = this.root.querySelector("#studio-canvas-wrap") as HTMLElement | null;
    const avail = Math.max(160, Math.min(wrap?.clientWidth || 480, wrap?.clientHeight || 420) - 24);
    this.zoom = Math.max(2, Math.min(12, Math.floor(avail / span)));
    this.panX = 0;
    this.panY = 0;
    this.previewZoom = span >= 96 ? 1 : span >= 64 ? 2 : 4;
  }

  private renderAll(): void {
    this.renderRoster();
    this.renderToolbar();
    this.renderPalette();
    this.renderLayers();
    this.renderTags();
    this.renderTimeline();
    this.drawCanvas();
  }

  private renderRoster(): void {
    const roster = this.root.querySelector("#studio-roster");
    if (!roster) return;
    roster.innerHTML = `<div class="studio-label">Asset Roster</div>` + getPack().assets.map((asset) => {
      return `<button type="button" class="roster-item${asset.id === this.asset.id ? " active" : ""}" data-id="${asset.id}">
        <canvas width="32" height="32" data-thumb="${asset.id}"></canvas>
        <span>${asset.name}</span>
      </button>`;
    }).join("");
    roster.querySelectorAll("canvas[data-thumb]").forEach((node) => {
      const canvas = node as HTMLCanvasElement;
      const id = canvas.getAttribute("data-thumb") || "";
      const asset = id === this.asset.id ? this.asset : getAsset(id);
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 32, 32);
      const sprite = compositeFrame(asset, 0);
      const scale = Math.min(32 / asset.gridWidth, 32 / asset.gridHeight);
      const dw = Math.max(1, Math.round(asset.gridWidth * scale));
      const dh = Math.max(1, Math.round(asset.gridHeight * scale));
      ctx.drawImage(sprite, 0, 0, asset.gridWidth, asset.gridHeight, Math.floor((32 - dw) / 2), Math.floor((32 - dh) / 2), dw, dh);
    });
  }

  private renderToolbar(): void {
    const bar = this.root.querySelector("#studio-tools");
    if (!bar) return;
    bar.innerHTML = `
      ${TOOLS.map(([id, label]) => `<button type="button" data-act="tool-${id}" class="${this.tool === id ? "active" : ""}">${label}</button>`).join("")}
      <button type="button" data-act="mirror" class="${this.mirror ? "active" : ""}">Mirror</button>
      <button type="button" data-act="onion" class="${this.onion ? "active" : ""}">Onion</button>
      <button type="button" data-act="grid" class="${this.grid ? "active" : ""}">Grid</button>
      <button type="button" data-act="zoom-out">-</button>
      <button type="button" data-act="zoom-in">+</button>
      <button type="button" data-act="nudge-left">←</button>
      <button type="button" data-act="nudge-right">→</button>
      <button type="button" data-act="nudge-up">↑</button>
      <button type="button" data-act="nudge-down">↓</button>
      <div class="studio-row studio-sizes">
        ${GRID_SIZES.map((size) => `<button type="button" data-act="size" data-size="${size}" class="${this.asset.gridWidth === size ? "active" : ""}">${size}</button>`).join("")}
      </div>
    `;
  }

  private renderPalette(): void {
    const box = this.root.querySelector("#studio-palette");
    if (!box) return;
    box.innerHTML = `<div class="studio-label">32-Color Palette</div>
      <div class="swatches">${this.asset.palette.map((hex, i) => `
        <button type="button" class="swatch${this.color === i ? " active" : ""}${i === 0 ? " transparent" : ""}" data-act="swatch" data-index="${i}" style="background:${i === 0 ? "transparent" : hex}" title="${i}"></button>
      `).join("")}</div>
      <label class="studio-row">Edit
        <input id="palette-color" type="color" value="${this.asset.palette[Math.max(1, this.color)].slice(0, 7)}" ${this.color === 0 ? "disabled" : ""} />
      </label>
      <div class="studio-row presets">${Object.keys(PRESET_PALETTES).map((name) => `<button type="button" data-act="preset" data-preset="${name}">${name}</button>`).join("")}</div>`;
    const input = box.querySelector("#palette-color") as HTMLInputElement | null;
    input?.addEventListener("input", () => {
      if (this.color === 0) return;
      this.pushUndo();
      this.asset.palette[this.color] = input.value;
      this.renderPalette();
      this.drawCanvas();
      this.autosave();
    });
  }

  private renderLayers(): void {
    const box = this.root.querySelector("#studio-layers");
    if (!box) return;
    box.innerHTML = `<div class="studio-label">Layers</div>` + this.asset.layers.map((layer, i) => `
      <button type="button" class="layer-item${i === this.layer ? " active" : ""}" data-layer="${i}">${layer.visible ? "◉" : "○"} ${layer.name}</button>
    `).join("") + `<div class="studio-row">
      <button type="button" data-act="add-layer">Add</button>
      <button type="button" data-act="toggle-layer">Hide</button>
      <button type="button" data-act="rename-layer">Rename</button>
      <button type="button" data-act="layer-up">Up</button>
      <button type="button" data-act="layer-down">Down</button>
      <button type="button" data-act="merge-layer">Merge</button>
    </div>`;
    box.querySelectorAll("[data-layer]").forEach((node) => {
      node.addEventListener("click", () => {
        this.layer = Number((node as HTMLElement).getAttribute("data-layer") || 0);
        this.renderLayers();
      });
    });
  }

  private renderTags(): void {
    const box = this.root.querySelector("#studio-tags");
    if (!box) return;
    const tag = this.asset.tags.find((item) => item.name === this.activeTag) ?? this.asset.tags[0];
    box.innerHTML = `<div class="studio-label">Animation Tags</div>
      <div class="studio-row">${this.asset.tags.map((item) => `<button type="button" data-act="tag" data-tag="${item.name}" class="${item.name === this.activeTag ? "active" : ""}">${item.name}</button>`).join("")}</div>
      <div class="studio-row">
        <label>From <input id="tag-from" type="number" min="0" value="${tag?.from ?? 0}" /></label>
        <label>To <input id="tag-to" type="number" min="0" value="${tag?.to ?? 0}" /></label>
        <label>FPS <input id="tag-fps" type="number" min="1" value="${tag?.fps ?? 8}" /></label>
        <button type="button" data-act="tag-apply">Set Tag</button>
      </div>`;
  }

  private renderTimeline(): void {
    const box = this.root.querySelector("#studio-timeline");
    if (!box) return;
    const count = frameCount(this.asset);
    box.innerHTML = `<div class="studio-row">
      <button type="button" data-act="add-frame">Add</button>
      <button type="button" data-act="dup-frame">Duplicate</button>
      <button type="button" data-act="del-frame">Delete</button>
      <button type="button" data-act="frame-left">◀</button>
      <button type="button" data-act="frame-right">▶</button>
    </div>
    <div class="frame-strip">${Array.from({ length: count }, (_, i) => `<button type="button" data-act="frame" data-frame="${i}" class="${i === this.frame ? "active" : ""}">${i}</button>`).join("")}</div>`;
  }

  private resizeCanvas(): void {
    const wrap = this.root.querySelector("#studio-canvas-wrap") as HTMLElement | null;
    const w = Math.max(280, wrap?.clientWidth || 480);
    const h = Math.max(280, wrap?.clientHeight || 420);
    this.canvas.width = w;
    this.canvas.height = h;
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
  }

  private drawCanvas(): void {
    const ctx = this.canvas.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#120c18";
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    const ox = Math.round((this.canvas.width - this.asset.gridWidth * this.zoom) / 2 + this.panX);
    const oy = Math.round((this.canvas.height - this.asset.gridHeight * this.zoom) / 2 + this.panY);

    for (let y = 0; y < this.asset.gridHeight; y++) {
      for (let x = 0; x < this.asset.gridWidth; x++) {
        const chk = (x + y) & 1;
        ctx.fillStyle = chk ? "#2a2230" : "#1c1622";
        ctx.fillRect(ox + x * this.zoom, oy + y * this.zoom, this.zoom, this.zoom);
      }
    }

    if (this.onion) {
      this.blitGhost(ctx, this.frame - 1, ox, oy, "rgba(80,140,255,0.35)");
      this.blitGhost(ctx, this.frame + 1, ox, oy, "rgba(255,80,90,0.35)");
    }

    const sprite = this.compositeWorking(this.frame);
    ctx.drawImage(sprite, 0, 0, this.asset.gridWidth, this.asset.gridHeight, ox, oy, this.asset.gridWidth * this.zoom, this.asset.gridHeight * this.zoom);

    if (this.grid && this.zoom >= 6) {
      ctx.strokeStyle = "rgba(255,255,255,0.12)";
      ctx.beginPath();
      for (let x = 0; x <= this.asset.gridWidth; x++) {
        ctx.moveTo(ox + x * this.zoom + 0.5, oy);
        ctx.lineTo(ox + x * this.zoom + 0.5, oy + this.asset.gridHeight * this.zoom);
      }
      for (let y = 0; y <= this.asset.gridHeight; y++) {
        ctx.moveTo(ox, oy + y * this.zoom + 0.5);
        ctx.lineTo(ox + this.asset.gridWidth * this.zoom, oy + y * this.zoom + 0.5);
      }
      ctx.stroke();
    }
  }

  private blitGhost(ctx: CanvasRenderingContext2D, frame: number, ox: number, oy: number, tint: string): void {
    if (frame < 0 || frame >= frameCount(this.asset)) return;
    const sprite = this.compositeWorking(frame);
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.drawImage(sprite, 0, 0, this.asset.gridWidth, this.asset.gridHeight, ox, oy, this.asset.gridWidth * this.zoom, this.asset.gridHeight * this.zoom);
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = tint;
    ctx.fillRect(ox, oy, this.asset.gridWidth * this.zoom, this.asset.gridHeight * this.zoom);
    ctx.restore();
  }

  private compositeWorking(frame: number): HTMLCanvasElement {
    return compositeFrame(this.asset, frame);
  }

  private canvasPoint(e: PointerEvent): Point | null {
    const rect = this.canvas.getBoundingClientRect();
    const sx = ((e.clientX - rect.left) / rect.width) * this.canvas.width;
    const sy = ((e.clientY - rect.top) / rect.height) * this.canvas.height;
    const ox = Math.round((this.canvas.width - this.asset.gridWidth * this.zoom) / 2 + this.panX);
    const oy = Math.round((this.canvas.height - this.asset.gridHeight * this.zoom) / 2 + this.panY);
    const x = Math.floor((sx - ox) / this.zoom);
    const y = Math.floor((sy - oy) / this.zoom);
    if (x < 0 || y < 0 || x >= this.asset.gridWidth || y >= this.asset.gridHeight) return null;
    return { x, y };
  }

  private pointerDown(e: PointerEvent): void {
    this.canvas.setPointerCapture(e.pointerId);
    if (e.button === 1 || e.button === 2 || e.shiftKey) {
      this.panning = true;
      this.lastPan = { x: e.clientX, y: e.clientY };
      return;
    }
    const pt = this.canvasPoint(e);
    if (!pt) return;
    if (this.tool === "pick") {
      this.color = this.sample(pt.x, pt.y);
      this.renderPalette();
      return;
    }
    this.pushUndo();
    this.drawing = true;
    this.stroke = [pt];
    this.shapeStart = pt;
    if (this.tool === "fill") this.flood(pt.x, pt.y, this.color);
    else if (this.tool === "pencil" || this.tool === "eraser") this.plot(pt.x, pt.y, this.tool === "eraser" ? 0 : this.color);
    this.drawCanvas();
  }

  private pointerMove(e: PointerEvent): void {
    if (this.panning && this.lastPan) {
      this.panX += e.clientX - this.lastPan.x;
      this.panY += e.clientY - this.lastPan.y;
      this.lastPan = { x: e.clientX, y: e.clientY };
      this.drawCanvas();
      return;
    }
    if (!this.drawing) return;
    const pt = this.canvasPoint(e);
    if (!pt) return;
    if (this.tool === "pencil" || this.tool === "eraser") {
      const prev = this.stroke[this.stroke.length - 1];
      this.line(prev.x, prev.y, pt.x, pt.y, this.tool === "eraser" ? 0 : this.color, true);
      this.stroke.push(pt);
      this.pixelPerfect();
    } else if (this.tool === "line" || this.tool === "rect") {
      this.stroke.push(pt);
    }
    this.drawCanvas();
  }

  private pointerUp(): void {
    const drew = this.drawing;
    if (this.drawing && this.shapeStart && (this.tool === "line" || this.tool === "rect")) {
      const end = this.stroke[this.stroke.length - 1] ?? this.shapeStart;
      if (this.tool === "line") this.line(this.shapeStart.x, this.shapeStart.y, end.x, end.y, this.color, false);
      else this.rectangle(this.shapeStart, end, this.color);
    }
    if (this.drawing) this.autosave();
    this.drawing = false;
    this.panning = false;
    this.lastPan = null;
    this.shapeStart = null;
    this.drawCanvas();
    if (drew) this.renderRoster();
  }

  private pixels(): Uint8Array {
    return this.asset.layers[this.layer].frames[this.frame];
  }

  private plot(x: number, y: number, color: number): void {
    if (x < 0 || y < 0 || x >= this.asset.gridWidth || y >= this.asset.gridHeight) return;
    this.pixels()[y * this.asset.gridWidth + x] = color;
    if (this.mirror) {
      const mx = this.asset.gridWidth - 1 - x;
      this.pixels()[y * this.asset.gridWidth + mx] = color;
    }
  }

  private sample(x: number, y: number): number {
    for (let i = this.asset.layers.length - 1; i >= 0; i--) {
      const layer = this.asset.layers[i];
      if (!layer.visible) continue;
      const v = layer.frames[this.frame][y * this.asset.gridWidth + x];
      if (v) return v;
    }
    return 0;
  }

  private line(x0: number, y0: number, x1: number, y1: number, color: number, record: boolean): void {
    let dx = Math.abs(x1 - x0);
    let dy = Math.abs(y1 - y0);
    const sx = x0 < x1 ? 1 : -1;
    const sy = y0 < y1 ? 1 : -1;
    let err = dx - dy;
    let x = x0;
    let y = y0;
    while (true) {
      this.plot(x, y, color);
      if (record) this.stroke.push({ x, y });
      if (x === x1 && y === y1) break;
      const e2 = 2 * err;
      if (e2 > -dy) {
        err -= dy;
        x += sx;
      }
      if (e2 < dx) {
        err += dx;
        y += sy;
      }
    }
  }

  private pixelPerfect(): void {
    if (this.stroke.length < 3) return;
    const a = this.stroke[this.stroke.length - 3];
    const b = this.stroke[this.stroke.length - 2];
    const c = this.stroke[this.stroke.length - 1];
    const corner = (b.x === a.x && b.y === c.y) || (b.y === a.y && b.x === c.x);
    if (corner && a.x !== c.x && a.y !== c.y) {
      this.plot(b.x, b.y, this.sample(b.x, b.y) === (this.tool === "eraser" ? 0 : this.color) ? 0 : this.sample(b.x, b.y));
      // erase the L corner pixel from this stroke
      this.pixels()[b.y * this.asset.gridWidth + b.x] = 0;
      this.stroke.splice(this.stroke.length - 2, 1);
    }
  }

  private rectangle(a: Point, b: Point, color: number): void {
    const x0 = Math.min(a.x, b.x);
    const x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y);
    const y1 = Math.max(a.y, b.y);
    for (let x = x0; x <= x1; x++) {
      this.plot(x, y0, color);
      this.plot(x, y1, color);
    }
    for (let y = y0; y <= y1; y++) {
      this.plot(x0, y, color);
      this.plot(x1, y, color);
    }
  }

  private flood(x: number, y: number, color: number): void {
    const target = this.pixels()[y * this.asset.gridWidth + x];
    if (target === color) return;
    const stack = [{ x, y }];
    while (stack.length) {
      const p = stack.pop()!;
      if (p.x < 0 || p.y < 0 || p.x >= this.asset.gridWidth || p.y >= this.asset.gridHeight) continue;
      const i = p.y * this.asset.gridWidth + p.x;
      if (this.pixels()[i] !== target) continue;
      this.pixels()[i] = color;
      stack.push({ x: p.x + 1, y: p.y }, { x: p.x - 1, y: p.y }, { x: p.x, y: p.y + 1 }, { x: p.x, y: p.y - 1 });
    }
  }

  private nudge(dx: number, dy: number): void {
    this.pushUndo();
    const w = this.asset.gridWidth;
    const h = this.asset.gridHeight;
    const src = cloneFrame(this.pixels());
    const dst = this.pixels();
    dst.fill(0);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const nx = x + dx;
        const ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
        dst[ny * w + nx] = src[y * w + x];
      }
    }
    this.autosave();
    this.drawCanvas();
  }

  private addFrame(duplicate: boolean): void {
    this.pushUndo();
    const insert = this.frame + 1;
    for (const layer of this.asset.layers) {
      const src = duplicate ? cloneFrame(layer.frames[this.frame]) : new Uint8Array(this.asset.gridWidth * this.asset.gridHeight);
      layer.frames.splice(insert, 0, src);
    }
    this.frame = insert;
    this.shiftTags(insert, 1);
    this.autosave();
    this.renderTimeline();
    this.drawCanvas();
  }

  private deleteFrame(): void {
    if (frameCount(this.asset) <= 1) return;
    this.pushUndo();
    for (const layer of this.asset.layers) layer.frames.splice(this.frame, 1);
    this.shiftTags(this.frame, -1);
    this.frame = Math.min(this.frame, frameCount(this.asset) - 1);
    this.autosave();
    this.renderTimeline();
    this.drawCanvas();
  }

  private reorderFrame(dir: number): void {
    const next = this.frame + dir;
    if (next < 0 || next >= frameCount(this.asset)) return;
    this.pushUndo();
    for (const layer of this.asset.layers) {
      const tmp = layer.frames[this.frame];
      layer.frames[this.frame] = layer.frames[next];
      layer.frames[next] = tmp;
    }
    this.frame = next;
    this.autosave();
    this.renderTimeline();
    this.drawCanvas();
  }

  private shiftTags(at: number, delta: number): void {
    for (const tag of this.asset.tags) {
      if (tag.from >= at) tag.from = Math.max(0, tag.from + delta);
      if (tag.to >= at) tag.to = Math.max(tag.from, tag.to + delta);
      tag.to = Math.min(tag.to, frameCount(this.asset) - 1);
    }
  }

  private addLayer(): void {
    this.pushUndo();
    const frames = Array.from({ length: frameCount(this.asset) }, () => new Uint8Array(this.asset.gridWidth * this.asset.gridHeight));
    this.asset.layers.push({ id: `layer-${Date.now()}`, name: `Layer ${this.asset.layers.length + 1}`, visible: true, frames });
    this.layer = this.asset.layers.length - 1;
    this.autosave();
    this.renderLayers();
  }

  private toggleLayer(): void {
    this.asset.layers[this.layer].visible = !this.asset.layers[this.layer].visible;
    this.autosave();
    this.renderLayers();
    this.drawCanvas();
  }

  private renameLayer(): void {
    const name = prompt("Layer name", this.asset.layers[this.layer].name);
    if (!name) return;
    this.asset.layers[this.layer].name = name;
    this.autosave();
    this.renderLayers();
  }

  private reorderLayer(dir: number): void {
    const next = this.layer + dir;
    if (next < 0 || next >= this.asset.layers.length) return;
    this.pushUndo();
    const tmp = this.asset.layers[this.layer];
    this.asset.layers[this.layer] = this.asset.layers[next];
    this.asset.layers[next] = tmp;
    this.layer = next;
    this.autosave();
    this.renderLayers();
    this.drawCanvas();
  }

  private mergeDown(): void {
    if (this.layer <= 0) return;
    this.pushUndo();
    const top = this.asset.layers[this.layer];
    const bot = this.asset.layers[this.layer - 1];
    for (let f = 0; f < top.frames.length; f++) {
      for (let i = 0; i < top.frames[f].length; i++) {
        if (top.frames[f][i]) bot.frames[f][i] = top.frames[f][i];
      }
    }
    this.asset.layers.splice(this.layer, 1);
    this.layer -= 1;
    this.autosave();
    this.renderLayers();
    this.drawCanvas();
  }

  private resizeGrid(size: GridSize): void {
    if (this.asset.gridWidth === size && this.asset.gridHeight === size) return;
    this.pushUndo();
    const oldW = this.asset.gridWidth;
    const oldH = this.asset.gridHeight;
    this.asset.gridWidth = size;
    this.asset.gridHeight = size;
    for (const layer of this.asset.layers) {
      layer.frames = layer.frames.map((frame) => {
        const next = new Uint8Array(size * size);
        const copyW = Math.min(oldW, size);
        const copyH = Math.min(oldH, size);
        for (let y = 0; y < copyH; y++) {
          for (let x = 0; x < copyW; x++) next[y * size + x] = frame[y * oldW + x];
        }
        return next;
      });
    }
    ensureFrameCount(this.asset, frameCount(this.asset));
    this.fitZoom();
    this.autosave();
    this.resizeCanvas();
    this.renderAll();
  }

  private applyPreset(name: string): void {
    const preset = PRESET_PALETTES[name];
    if (!preset) return;
    this.pushUndo();
    const next = [...preset];
    while (next.length < PALETTE_SIZE) next.push("#000000");
    next.length = PALETTE_SIZE;
    next[0] = "#00000000";
    this.asset.palette = next;
    this.autosave();
    this.renderPalette();
    this.drawCanvas();
  }

  private applyTagRange(): void {
    const tag = this.asset.tags.find((item) => item.name === this.activeTag);
    if (!tag) return;
    const from = Number((this.root.querySelector("#tag-from") as HTMLInputElement).value);
    const to = Number((this.root.querySelector("#tag-to") as HTMLInputElement).value);
    const fps = Number((this.root.querySelector("#tag-fps") as HTMLInputElement).value);
    tag.from = Math.max(0, Math.min(frameCount(this.asset) - 1, from));
    tag.to = Math.max(tag.from, Math.min(frameCount(this.asset) - 1, to));
    tag.fps = Math.max(1, fps || 8);
    this.autosave();
    this.say(`Tag ${tag.name}: ${tag.from}-${tag.to} @ ${tag.fps}fps`);
  }

  private importImage(): void {
    const file = this.imageImport.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      this.pushUndo();
      const tmp = document.createElement("canvas");
      tmp.width = this.asset.gridWidth;
      tmp.height = this.asset.gridHeight;
      const ctx = tmp.getContext("2d");
      if (!ctx) return;
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, tmp.width, tmp.height);
      ctx.drawImage(img, 0, 0, tmp.width, tmp.height);
      const data = ctx.getImageData(0, 0, tmp.width, tmp.height).data;
      const dest = this.pixels();
      for (let i = 0; i < dest.length; i++) {
        dest[i] = nearestPaletteIndex(this.asset.palette, data[i * 4], data[i * 4 + 1], data[i * 4 + 2], data[i * 4 + 3]);
      }
      URL.revokeObjectURL(url);
      this.autosave();
      this.drawCanvas();
      this.say("Imported image onto current frame");
    };
    img.src = url;
    this.imageImport.value = "";
  }

  private importProject(): void {
    const file = this.projectImport.files?.[0];
    if (!file) return;
    file.text().then((text) => {
      importPackJson(text);
      this.loadAsset(this.asset.id);
      this.say("Imported sprite project");
    }).catch(() => this.say("Could not import JSON"));
    this.projectImport.value = "";
  }

  private exportSheet(): void {
    const count = frameCount(this.asset);
    const sheet = document.createElement("canvas");
    sheet.width = this.asset.gridWidth * count;
    sheet.height = this.asset.gridHeight;
    const ctx = sheet.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    const frames: Record<string, unknown> = {};
    for (let i = 0; i < count; i++) {
      const sprite = compositeFrame(this.asset, i);
      ctx.drawImage(sprite, i * this.asset.gridWidth, 0);
      frames[`${this.asset.id} ${i}`] = {
        frame: { x: i * this.asset.gridWidth, y: 0, w: this.asset.gridWidth, h: this.asset.gridHeight },
        rotated: false,
        trimmed: false,
        spriteSourceSize: { x: 0, y: 0, w: this.asset.gridWidth, h: this.asset.gridHeight },
        sourceSize: { w: this.asset.gridWidth, h: this.asset.gridHeight },
        duration: 100,
      };
    }
    const atlas = {
      frames,
      meta: {
        app: "Fright Club 32-Bit Sprite Studio",
        image: `${this.asset.id}.png`,
        format: "RGBA8888",
        size: { w: sheet.width, h: sheet.height },
        scale: "1",
        frameTags: this.asset.tags.map((tag: AnimTag) => ({
          name: tag.name,
          from: tag.from,
          to: tag.to,
          direction: "forward",
          fps: tag.fps,
        })),
      },
    };
    sheet.toBlob((blob) => {
      if (!blob) return;
      this.downloadBlob(`${this.asset.id}.png`, blob);
      this.download(`${this.asset.id}.json`, JSON.stringify(atlas, null, 2), "application/json");
    });
  }

  private download(name: string, text: string, type: string): void {
    this.downloadBlob(name, new Blob([text], { type }));
  }

  private downloadBlob(name: string, blob: Blob): void {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  private pushUndo(): void {
    this.undo.push({ asset: cloneAsset(this.asset), frame: this.frame, layer: this.layer });
    if (this.undo.length > 80) this.undo.shift();
    this.redo = [];
  }

  private undoOnce(): void {
    const snap = this.undo.pop();
    if (!snap) return;
    this.redo.push({ asset: cloneAsset(this.asset), frame: this.frame, layer: this.layer });
    this.asset = snap.asset;
    this.frame = snap.frame;
    this.layer = snap.layer;
    this.autosave();
    this.renderAll();
  }

  private redoOnce(): void {
    const snap = this.redo.pop();
    if (!snap) return;
    this.undo.push({ asset: cloneAsset(this.asset), frame: this.frame, layer: this.layer });
    this.asset = snap.asset;
    this.frame = snap.frame;
    this.layer = snap.layer;
    this.autosave();
    this.renderAll();
  }

  private clearHistory(): void {
    this.undo = [];
    this.redo = [];
  }

  private autosave(): void {
    replaceAsset(this.asset);
  }

  private say(text: string): void {
    this.status.textContent = text;
  }

  private tick(ts: number): void {
    if (this.open) {
      this.previewTime = ts / 1000;
      this.drawPreview();
    }
    requestAnimationFrame((t) => this.tick(t));
  }

  private drawPreview(): void {
    const ctx = this.preview.getContext("2d");
    if (!ctx) return;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#120c18";
    ctx.fillRect(0, 0, this.preview.width, this.preview.height);
    const frame = frameForTag(this.asset, this.activeTag, this.previewTime);
    const scale = this.previewZoom;
    const w = this.asset.gridWidth * scale;
    const h = this.asset.gridHeight * scale;
    const x = Math.round((this.preview.width - w) / 2);
    const y = Math.round((this.preview.height - h) / 2);
    const sprite = compositeFrame(this.asset, frame);
    if (!this.previewFlip) ctx.drawImage(sprite, 0, 0, this.asset.gridWidth, this.asset.gridHeight, x, y, w, h);
    else {
      ctx.save();
      ctx.translate(x + w, y);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, 0, 0, this.asset.gridWidth, this.asset.gridHeight, 0, 0, w, h);
      ctx.restore();
    }
  }
}

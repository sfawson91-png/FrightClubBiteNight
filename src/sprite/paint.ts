export class PixelGrid {
  readonly w: number;
  readonly h: number;
  readonly px: (string | null)[][];

  constructor(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.px = Array.from({ length: h }, () => Array<string | null>(w).fill(null));
  }

  set(x: number, y: number, color: string | null): void {
    x |= 0;
    y |= 0;
    if (!color || x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.px[y][x] = color;
  }

  get(x: number, y: number): string | null {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return null;
    return this.px[y][x];
  }

  fillEllipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
      for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) this.set(x, y, color);
      }
    }
  }

  stampOutlineFrom(src: PixelGrid, ink: string): void {
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        if (src.get(x, y)) continue;
        if (src.get(x - 1, y) || src.get(x + 1, y) || src.get(x, y - 1) || src.get(x, y + 1)) {
          this.set(x, y, ink);
        }
      }
    }
  }

  stampFrom(src: PixelGrid, ink: string): void {
    this.stampOutlineFrom(src, ink);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const color = src.get(x, y);
        if (color) this.set(x, y, color);
      }
    }
  }

  toIndexed(palette: string[]): Uint8Array {
    const map = new Map<string, number>();
    palette.forEach((hex, i) => map.set(hex.toLowerCase(), i));
    const out = new Uint8Array(this.w * this.h);
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const color = this.px[y][x];
        if (!color) continue;
        const idx = map.get(color.toLowerCase());
        if (idx == null) throw new Error(`Color ${color} missing from palette`);
        out[y * this.w + x] = idx;
      }
    }
    return out;
  }
}

export const BUF_W = 640;
export const BUF_H = 360;
export const PX = 2;
/** World pixels per logical buffer pixel. 48px world tiles render as 32px art tiles. */
export const WORLD_PER_PIXEL = 1.5;
export const CAM_Y = 180;

export const PAL = {
  ink: "#0b0710",
  white: "#f4efe6",
  ruby: "#e0223c",
  rubyHi: "#ff7a8c",
  moss: "#3d6a38",
  stone: "#6a5a52",
  stoneHi: "#8a786c",
  stoneDk: "#3a302c",
  cobble: "#5a4a44",
  sky0: "#12081c",
  sky1: "#241038",
  sky2: "#3a1850",
  sky3: "#4a2060",
  moon: "#f0e2b8",
  moonSh: "#c8b888",
  lamp: "#ffb24a",
  flameHi: "#ffe08a",
};

export function createBuffer(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = BUF_W;
  canvas.height = BUF_H;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

export function px(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  if (x < 0 || y < 0 || x >= BUF_W || y >= BUF_H) return;
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, 1, 1);
}

export function rect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x | 0, y | 0, w, h);
}

const FONT: Record<string, string[]> = {
  A: ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
  B: ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
  C: ["01111", "10000", "10000", "10000", "10000", "10000", "01111"],
  D: ["11110", "10001", "10001", "10001", "10001", "10001", "11110"],
  E: ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
  F: ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
  G: ["01111", "10000", "10000", "10111", "10001", "10001", "01111"],
  H: ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
  I: ["11111", "00100", "00100", "00100", "00100", "00100", "11111"],
  J: ["00111", "00010", "00010", "00010", "00010", "10010", "01100"],
  K: ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
  L: ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
  M: ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
  N: ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
  O: ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
  P: ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
  Q: ["01110", "10001", "10001", "10001", "10101", "10010", "01101"],
  R: ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
  S: ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
  T: ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
  U: ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
  V: ["10001", "10001", "10001", "10001", "10001", "01010", "00100"],
  W: ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
  X: ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
  Y: ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
  Z: ["11111", "00001", "00010", "00100", "01000", "10000", "11111"],
  "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
  "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
  "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"],
  "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
  "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
  "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
  "6": ["01110", "10000", "10000", "11110", "10001", "10001", "01110"],
  "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
  "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
  "9": ["01110", "10001", "10001", "01111", "00001", "00001", "01110"],
  ":": ["00000", "00100", "00100", "00000", "00100", "00100", "00000"],
  " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
  "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
  ",": ["00000", "00000", "00000", "00000", "00100", "00100", "01000"],
  ".": ["00000", "00000", "00000", "00000", "00000", "00100", "00100"],
  "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
  x: ["00000", "10001", "01010", "00100", "01010", "10001", "00000"],
  "+": ["00000", "00100", "00100", "11111", "00100", "00100", "00000"],
  "?": ["01110", "10001", "00001", "00010", "00100", "00000", "00100"],
};

export function drawText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  color = PAL.white,
  shadow = PAL.ink,
): number {
  const str = String(text).toUpperCase();
  let cx = x;
  for (const ch of str) {
    const glyph = FONT[ch] || FONT[" "];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] === "1") {
          if (shadow) px(ctx, cx + gx + 1, y + gy + 1, shadow);
          px(ctx, cx + gx, y + gy, color);
        }
      }
    }
    cx += 6;
  }
  return cx;
}

export function textWidth(text: string): number {
  return String(text).length * 6;
}

export function drawTextScaled(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  scale = 2,
  color = PAL.white,
  shadow = PAL.ink,
): number {
  const str = String(text).toUpperCase();
  let cx = x;
  for (const ch of str) {
    const glyph = FONT[ch] || FONT[" "];
    for (let gy = 0; gy < 7; gy++) {
      for (let gx = 0; gx < 5; gx++) {
        if (glyph[gy][gx] !== "1") continue;
        if (shadow) rect(ctx, cx + (gx + 1) * scale, y + (gy + 1) * scale, scale, scale, shadow);
        rect(ctx, cx + gx * scale, y + gy * scale, scale, scale, color);
      }
    }
    cx += 6 * scale;
  }
  return cx;
}

export function textWidthScaled(text: string, scale = 2): number {
  return String(text).length * 6 * scale;
}

function hexRgb(hex: string): [number, number, number] {
  return [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
}

export function ditherSky(ctx: CanvasRenderingContext2D, time: number): void {
  const img = ctx.createImageData(BUF_W, BUF_H);
  const tick = (time * 2) | 0;
  for (let y = 0; y < BUF_H; y++) {
    const t = y / BUF_H;
    const base = hexRgb(t < 0.28 ? PAL.sky0 : t < 0.48 ? PAL.sky1 : t < 0.7 ? PAL.sky2 : PAL.sky3);
    const alt = hexRgb(t < 0.28 ? PAL.sky1 : t < 0.48 ? PAL.sky2 : t < 0.7 ? PAL.sky3 : "#5a2870");
    for (let x = 0; x < BUF_W; x++) {
      const band = y % 4 === 0 || y % 4 === 1;
      const useAlt = band && ((x + y + tick) & 1) === 0;
      const c = useAlt ? alt : base;
      const i = (y * BUF_W + x) * 4;
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
}

import { buildDefaultPackAssets } from "./art";
import { nearestPaletteIndex } from "./codec";
import { PALETTE_SIZE, type AnimTag, type SpriteAsset, type SpritePack } from "./types";

const BASE = "./assets/32bit";

export interface SheetAtlas {
  image: HTMLImageElement;
  frames: Array<{ x: number; y: number; w: number; h: number }>;
}

export interface Bitmaps32 {
  sky: HTMLImageElement;
  castle: HTMLImageElement;
  midground: HTMLImageElement;
  tiles: HTMLImageElement;
  vampire: SheetAtlas;
  werewolf: SheetAtlas;
  swampthing: SheetAtlas;
  waterSpit: SheetAtlas;
  skeleton: SheetAtlas;
  bat: SheetAtlas;
}

let bitmaps: Bitmaps32 | null = null;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

async function loadAtlas(png: string, json: string): Promise<SheetAtlas> {
  const [image, meta] = await Promise.all([
    loadImage(`${BASE}/${png}`),
    fetch(`${BASE}/${json}`).then((res) => {
      if (!res.ok) throw new Error(`Failed to load ${json}`);
      return res.json() as Promise<{ frames: Array<{ frame: { x: number; y: number; w: number; h: number } }> }>;
    }),
  ]);
  return { image, frames: meta.frames.map((frame) => frame.frame) };
}

export async function loadBitmaps32(): Promise<Bitmaps32> {
  if (bitmaps) return bitmaps;
  const [sky, castle, midground, tiles, vampire, werewolf, swampthing, waterSpit, skeleton, bat] = await Promise.all([
    loadImage(`${BASE}/bg_sky.png`),
    loadImage(`${BASE}/bg_castle.png`),
    loadImage(`${BASE}/bg_midground.png`),
    loadImage(`${BASE}/tiles_ground.png`),
    loadAtlas("vampire_sheet.png", "vampire_sheet.json"),
    loadAtlas("werewolf_sheet.png", "werewolf_sheet.json"),
    loadAtlas("swampthing_sheet.png", "swampthing_sheet.json"),
    loadAtlas("water_spit_sheet.png", "water_spit_sheet.json"),
    loadAtlas("skeleton_sheet.png", "skeleton_sheet.json"),
    loadAtlas("bat_sheet.png", "bat_sheet.json"),
  ]);
  bitmaps = { sky, castle, midground, tiles, vampire, werewolf, swampthing, waterSpit, skeleton, bat };
  return bitmaps;
}

export function getBitmaps32(): Bitmaps32 | null {
  return bitmaps;
}

function readImage(image: CanvasImageSource, w: number, h: number): ImageData {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, w, h);
}

function hexOf(r: number, g: number, b: number): string {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}`;
}

function buildPalette(samples: Array<[number, number, number]>): string[] {
  const counts = new Map<string, number>();
  for (const [r, g, b] of samples) {
    const key = hexOf(r, g, b);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  const palette = ["#00000000", ...ranked.slice(0, PALETTE_SIZE - 1)];
  while (palette.length < PALETTE_SIZE) palette.push("#000000");
  return palette;
}

function indexFrame(data: ImageData, palette: string[]): Uint8Array {
  const out = new Uint8Array(data.width * data.height);
  const exact = new Map(palette.map((hex, i) => [hex.toLowerCase(), i]));
  for (let i = 0; i < out.length; i++) {
    const o = i * 4;
    const a = data.data[o + 3];
    if (a < 24) continue;
    const hex = hexOf(data.data[o], data.data[o + 1], data.data[o + 2]);
    out[i] = exact.get(hex) ?? nearestPaletteIndex(palette, data.data[o], data.data[o + 1], data.data[o + 2], a);
  }
  return out;
}

function framesFromAtlas(atlas: SheetAtlas): { frames: Uint8Array[]; palette: string[]; w: number; h: number } {
  const w = atlas.frames[0]?.w ?? 32;
  const h = atlas.frames[0]?.h ?? 32;
  const sheet = readImage(atlas.image, atlas.image.width, atlas.image.height);
  const samples: Array<[number, number, number]> = [];
  const rawFrames: ImageData[] = [];
  for (const frame of atlas.frames) {
    const data = new ImageData(frame.w, frame.h);
    for (let y = 0; y < frame.h; y++) {
      for (let x = 0; x < frame.w; x++) {
        const si = ((frame.y + y) * sheet.width + (frame.x + x)) * 4;
        const di = (y * frame.w + x) * 4;
        data.data[di] = sheet.data[si];
        data.data[di + 1] = sheet.data[si + 1];
        data.data[di + 2] = sheet.data[si + 2];
        data.data[di + 3] = sheet.data[si + 3];
        if (sheet.data[si + 3] >= 24) samples.push([sheet.data[si], sheet.data[si + 1], sheet.data[si + 2]]);
      }
    }
    rawFrames.push(data);
  }
  const palette = buildPalette(samples);
  return { frames: rawFrames.map((data) => indexFrame(data, palette)), palette, w, h };
}

function framesFromTiles(image: HTMLImageElement, tile: number): { frames: Uint8Array[]; palette: string[] } {
  const sheet = readImage(image, image.width, image.height);
  const samples: Array<[number, number, number]> = [];
  const data = new ImageData(32, 32);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < 32; x++) {
      const si = (y * sheet.width + tile * 32 + x) * 4;
      const di = (y * 32 + x) * 4;
      data.data[di] = sheet.data[si];
      data.data[di + 1] = sheet.data[si + 1];
      data.data[di + 2] = sheet.data[si + 2];
      data.data[di + 3] = sheet.data[si + 3];
      if (sheet.data[si + 3] >= 24) samples.push([sheet.data[si], sheet.data[si + 1], sheet.data[si + 2]]);
    }
  }
  const palette = buildPalette(samples);
  const frame = indexFrame(data, palette);
  return { frames: [frame, frame, frame, frame], palette };
}

function padPalette(palette: string[]): string[] {
  const next = [...palette];
  while (next.length < PALETTE_SIZE) next.push("#000000");
  next.length = PALETTE_SIZE;
  next[0] = "#00000000";
  return next;
}

function replaceAsset(pack: SpritePack, asset: SpriteAsset): void {
  const index = pack.assets.findIndex((item) => item.id === asset.id);
  if (index >= 0) pack.assets[index] = asset;
  else pack.assets.push(asset);
}

function sheetAsset(
  id: string,
  name: string,
  role: SpriteAsset["role"],
  extracted: { frames: Uint8Array[]; palette: string[]; w: number; h: number },
  tags: AnimTag[],
): SpriteAsset {
  return {
    id,
    name,
    role,
    gridWidth: extracted.w,
    gridHeight: extracted.h,
    palette: extracted.palette,
    layers: [{ id: "body", name: "Body", visible: true, frames: extracted.frames }],
    tags,
  };
}

export async function buildHydratedPack(): Promise<SpritePack> {
  const maps = await loadBitmaps32();
  const generated = buildDefaultPackAssets().map((asset) => ({
    ...asset,
    palette: padPalette(asset.palette),
  }));
  const pack: SpritePack = { version: 1, assets: generated };

  replaceAsset(
    pack,
    sheetAsset("vampire", "Vampire", "player", framesFromAtlas(maps.vampire), [
      { name: "idle", from: 0, to: 3, fps: 6, loop: true },
      { name: "walk", from: 4, to: 7, fps: 10, loop: true },
      { name: "jump", from: 8, to: 9, fps: 8, loop: false },
      { name: "bite", from: 10, to: 13, fps: 12, loop: false },
      { name: "hurt", from: 0, to: 1, fps: 8, loop: true },
    ]),
  );
  replaceAsset(
    pack,
    sheetAsset("werewolf", "Werewolf", "player", framesFromAtlas(maps.werewolf), [
      { name: "idle", from: 0, to: 3, fps: 6, loop: true },
      { name: "walk", from: 4, to: 7, fps: 10, loop: true },
      { name: "jump", from: 8, to: 9, fps: 8, loop: false },
      { name: "attack", from: 10, to: 13, fps: 12, loop: false },
      { name: "hurt", from: 0, to: 1, fps: 8, loop: true },
    ]),
  );
  replaceAsset(
    pack,
    sheetAsset("swamp-thing", "Swamp Thing", "player", framesFromAtlas(maps.swampthing), [
      { name: "idle", from: 0, to: 3, fps: 6, loop: true },
      { name: "walk", from: 4, to: 7, fps: 9, loop: true },
      { name: "jump", from: 8, to: 9, fps: 8, loop: false },
      { name: "attack", from: 10, to: 13, fps: 12, loop: false },
      { name: "hurt", from: 0, to: 1, fps: 8, loop: true },
    ]),
  );
  replaceAsset(
    pack,
    sheetAsset("hooded-skeleton", "Hooded Skeleton", "enemy", framesFromAtlas(maps.skeleton), [
      { name: "walk", from: 0, to: 3, fps: 7, loop: true },
      { name: "idle", from: 0, to: 0, fps: 6, loop: true },
      { name: "hurt", from: 2, to: 2, fps: 8, loop: false },
    ]),
  );
  replaceAsset(
    pack,
    sheetAsset("vampire-bat", "Vampire Bat", "enemy", framesFromAtlas(maps.bat), [
      { name: "fly", from: 0, to: 3, fps: 10, loop: true },
      { name: "idle", from: 0, to: 3, fps: 8, loop: true },
      { name: "hurt", from: 1, to: 1, fps: 8, loop: false },
    ]),
  );
  const orb = framesFromTiles(maps.tiles, 4);
  replaceAsset(
    pack,
    sheetAsset("blood-orb", "Blood Orb", "pickup", { ...orb, w: 32, h: 32 }, [
      { name: "idle", from: 0, to: 3, fps: 8, loop: true },
    ]),
  );
  return pack;
}

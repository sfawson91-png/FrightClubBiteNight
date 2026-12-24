import {
  MAX_PALETTE_INDEX,
  PALETTE_SIZE,
  type AnimTag,
  type SerializedAsset,
  type SerializedPack,
  type SpriteAsset,
  type SpriteLayer,
  type SpritePack,
  type SpriteRole,
} from "./types";

const ROLES: SpriteRole[] = ["player", "enemy", "pickup"];

export function emptyFrame(width: number, height: number): Uint8Array {
  return new Uint8Array(width * height);
}

export function cloneFrame(frame: Uint8Array): Uint8Array {
  return new Uint8Array(frame);
}

export function cloneAsset(asset: SpriteAsset): SpriteAsset {
  return {
    ...asset,
    palette: [...asset.palette],
    tags: asset.tags.map((tag) => ({ ...tag })),
    layers: asset.layers.map((layer) => ({
      ...layer,
      frames: layer.frames.map(cloneFrame),
    })),
  };
}

export function clonePack(pack: SpritePack): SpritePack {
  return { version: 1, assets: pack.assets.map(cloneAsset) };
}

export function frameCount(asset: SpriteAsset): number {
  return asset.layers[0]?.frames.length ?? 0;
}

export function ensureFrameCount(asset: SpriteAsset, count: number): void {
  const size = asset.gridWidth * asset.gridHeight;
  for (const layer of asset.layers) {
    while (layer.frames.length < count) layer.frames.push(emptyFrame(asset.gridWidth, asset.gridHeight));
    if (layer.frames.length > count) layer.frames.length = count;
    for (let i = 0; i < layer.frames.length; i++) {
      if (layer.frames[i].length !== size) {
        const next = emptyFrame(asset.gridWidth, asset.gridHeight);
        next.set(layer.frames[i].subarray(0, Math.min(size, layer.frames[i].length)));
        layer.frames[i] = next;
      }
    }
  }
}

export function serializeAsset(asset: SpriteAsset): SerializedAsset {
  return {
    id: asset.id,
    name: asset.name,
    role: asset.role,
    gridWidth: asset.gridWidth,
    gridHeight: asset.gridHeight,
    palette: [...asset.palette],
    tags: asset.tags.map((tag) => ({ ...tag })),
    layers: asset.layers.map((layer) => ({
      id: layer.id,
      name: layer.name,
      visible: layer.visible,
      frames: layer.frames.map((frame) => Array.from(frame)),
    })),
  };
}

export function serializePack(pack: SpritePack): SerializedPack {
  return { version: 1, assets: pack.assets.map(serializeAsset) };
}

function asRole(value: unknown): SpriteRole {
  return ROLES.includes(value as SpriteRole) ? (value as SpriteRole) : "enemy";
}

function asTag(value: unknown): AnimTag | null {
  if (!value || typeof value !== "object") return null;
  const tag = value as Partial<AnimTag>;
  if (typeof tag.name !== "string") return null;
  return {
    name: tag.name,
    from: Math.max(0, Number(tag.from) || 0),
    to: Math.max(0, Number(tag.to) || 0),
    fps: Math.max(1, Number(tag.fps) || 8),
    loop: tag.loop !== false,
  };
}

export function hydrateAsset(raw: unknown): SpriteAsset {
  if (!raw || typeof raw !== "object") throw new Error("Invalid sprite asset");
  const src = raw as Partial<SerializedAsset>;
  const gridWidth = Number(src.gridWidth) || 32;
  const gridHeight = Number(src.gridHeight) || 32;
  const size = gridWidth * gridHeight;
  const palette = Array.isArray(src.palette) ? src.palette.map(String) : [];
  while (palette.length < PALETTE_SIZE) palette.push("#000000");
  palette.length = PALETTE_SIZE;
  palette[0] = "#00000000";

  const layersIn = Array.isArray(src.layers) ? src.layers : [];
  const layers: SpriteLayer[] = layersIn.map((layer, index) => {
    const framesIn = Array.isArray(layer?.frames) ? layer.frames : [];
    const frames = framesIn.map((frame) => {
      const out = emptyFrame(gridWidth, gridHeight);
      const list = Array.isArray(frame) ? frame : [];
      for (let i = 0; i < size; i++) out[i] = Math.max(0, Math.min(MAX_PALETTE_INDEX, Number(list[i]) || 0));
      return out;
    });
    if (!frames.length) frames.push(emptyFrame(gridWidth, gridHeight));
    return {
      id: typeof layer?.id === "string" ? layer.id : `layer-${index}`,
      name: typeof layer?.name === "string" ? layer.name : `Layer ${index + 1}`,
      visible: layer?.visible !== false,
      frames,
    };
  });
  if (!layers.length) {
    layers.push({
      id: "layer-0",
      name: "Body",
      visible: true,
      frames: [emptyFrame(gridWidth, gridHeight)],
    });
  }

  const tags = (Array.isArray(src.tags) ? src.tags : []).map(asTag).filter((tag): tag is AnimTag => !!tag);
  const asset: SpriteAsset = {
    id: typeof src.id === "string" ? src.id : "asset",
    name: typeof src.name === "string" ? src.name : "Sprite",
    role: asRole(src.role),
    gridWidth,
    gridHeight,
    palette,
    layers,
    tags: tags.length ? tags : [{ name: "idle", from: 0, to: 0, fps: 6, loop: true }],
  };
  const count = Math.max(...asset.layers.map((layer) => layer.frames.length));
  ensureFrameCount(asset, count);
  for (const tag of asset.tags) {
    tag.from = Math.min(tag.from, count - 1);
    tag.to = Math.min(Math.max(tag.to, tag.from), count - 1);
  }
  return asset;
}

export function hydratePack(raw: unknown): SpritePack {
  if (!raw || typeof raw !== "object") throw new Error("Invalid sprite pack");
  const src = raw as Partial<SerializedPack>;
  const assets = Array.isArray(src.assets) ? src.assets.map(hydrateAsset) : [];
  return { version: 1, assets };
}

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.slice(0, 6);
  return [parseInt(full.slice(0, 2), 16) || 0, parseInt(full.slice(2, 4), 16) || 0, parseInt(full.slice(4, 6), 16) || 0];
}

export function nearestPaletteIndex(palette: string[], r: number, g: number, b: number, a: number): number {
  if (a < 24) return 0;
  let best = 1;
  let bestDist = Infinity;
  for (let i = 1; i < palette.length; i++) {
    const [pr, pg, pb] = hexToRgb(palette[i]);
    const dist = (pr - r) ** 2 + (pg - g) ** 2 + (pb - b) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

export function rowsToFrame(rows: string[], paletteKeys: string): Uint8Array {
  const h = rows.length;
  const w = rows[0]?.length ?? 0;
  const out = emptyFrame(w, h);
  for (let y = 0; y < h; y++) {
    if (rows[y].length !== w) throw new Error(`Sprite row ${y} width ${rows[y].length} != ${w}`);
    for (let x = 0; x < w; x++) {
      const ch = rows[y][x];
      if (ch === "." || ch === "0") continue;
      const idx = paletteKeys.indexOf(ch);
      if (idx < 0) throw new Error(`Unknown palette key ${ch}`);
      out[y * w + x] = idx;
    }
  }
  return out;
}

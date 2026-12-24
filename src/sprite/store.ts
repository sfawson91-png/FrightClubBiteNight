import { buildDefaultPackAssets } from "./art";
import { cloneAsset, clonePack, hydratePack, serializePack } from "./codec";
import { invalidateSpriteCache } from "./cache";
import { PALETTE_SIZE, STORAGE_KEY, type SpriteAsset, type SpritePack } from "./types";

let pack: SpritePack | null = null;
let hydratedDefaults: SpritePack | null = null;
const customIds = new Set<string>();
const listeners = new Set<() => void>();

function padPalette(asset: SpriteAsset): SpriteAsset {
  const palette = [...asset.palette];
  while (palette.length < PALETTE_SIZE) palette.push("#000000");
  palette.length = PALETTE_SIZE;
  palette[0] = "#00000000";
  return { ...asset, palette };
}

function signature(asset: SpriteAsset): string {
  return JSON.stringify({
    gridWidth: asset.gridWidth,
    gridHeight: asset.gridHeight,
    palette: asset.palette,
    tags: asset.tags,
    layers: asset.layers.map((layer) => ({
      id: layer.id,
      visible: layer.visible,
      frames: layer.frames.map((frame) => Array.from(frame)),
    })),
  });
}

function refreshCustomFlags(current: SpritePack, defaults: SpritePack): void {
  customIds.clear();
  const byId = new Map(defaults.assets.map((asset) => [asset.id, asset]));
  for (const asset of current.assets) {
    const base = byId.get(asset.id);
    if (!base || signature(asset) !== signature(base)) customIds.add(asset.id);
  }
}

export function usesCustomArt(id: string): boolean {
  return customIds.has(id);
}

export function setHydratedDefaults(next: SpritePack): void {
  hydratedDefaults = next;
  pack = null;
}

export function defaultPack(): SpritePack {
  if (hydratedDefaults) return clonePack(hydratedDefaults);
  return { version: 1, assets: buildDefaultPackAssets().map(padPalette) };
}

export function loadPack(): SpritePack {
  if (pack) return pack;
  const defaults = defaultPack();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = hydratePack(JSON.parse(raw));
      const byId = new Map(saved.assets.map((asset) => [asset.id, asset]));
      pack = {
        version: 1,
        assets: defaults.assets.map((asset) => byId.get(asset.id) ?? asset),
      };
      for (const asset of saved.assets) {
        if (!pack.assets.some((item) => item.id === asset.id)) pack.assets.push(asset);
      }
      refreshCustomFlags(pack, defaults);
      return pack;
    }
  } catch {
    // Fall back to the baked default pack if saved data is unreadable.
  }
  pack = defaults;
  customIds.clear();
  return pack;
}

export function getPack(): SpritePack {
  return loadPack();
}

export function getAsset(id: string): SpriteAsset {
  const found = getPack().assets.find((asset) => asset.id === id);
  if (!found) throw new Error(`Missing sprite asset ${id}`);
  return found;
}

export function savePack(next: SpritePack = getPack()): void {
  pack = next;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(serializePack(next)));
  invalidateSpriteCache();
  for (const listener of listeners) listener();
}

export function replaceAsset(asset: SpriteAsset): void {
  const current = getPack();
  const index = current.assets.findIndex((item) => item.id === asset.id);
  if (index >= 0) current.assets[index] = cloneAsset(asset);
  else current.assets.push(cloneAsset(asset));
  const base = defaultPack().assets.find((item) => item.id === asset.id);
  if (!base || signature(asset) !== signature(base)) customIds.add(asset.id);
  else customIds.delete(asset.id);
  savePack(current);
}

export function resetAsset(id: string): SpriteAsset {
  const defaults = defaultPack();
  const fresh = defaults.assets.find((asset) => asset.id === id);
  if (!fresh) throw new Error(`No default sprite for ${id}`);
  const current = getPack();
  const index = current.assets.findIndex((item) => item.id === id);
  if (index >= 0) current.assets[index] = cloneAsset(fresh);
  else current.assets.push(cloneAsset(fresh));
  customIds.delete(id);
  savePack(current);
  return cloneAsset(fresh);
}

export function resetPack(): SpritePack {
  localStorage.removeItem(STORAGE_KEY);
  pack = defaultPack();
  customIds.clear();
  invalidateSpriteCache();
  for (const listener of listeners) listener();
  return pack;
}

export function onPackChange(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function exportPackJson(): string {
  return JSON.stringify(serializePack(getPack()), null, 2);
}

export function importPackJson(text: string): SpritePack {
  const next = hydratePack(JSON.parse(text));
  if (!next.assets.length) throw new Error("Sprite pack has no assets");
  refreshCustomFlags(next, defaultPack());
  savePack(next);
  return next;
}

export function workingCopy(): SpritePack {
  return clonePack(getPack());
}

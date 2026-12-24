import { hexToRgb } from "./codec";
import type { AnimTag, SpriteAsset } from "./types";

const canvases = new Map<string, HTMLCanvasElement>();

function assetKey(asset: SpriteAsset): string {
  return `${asset.id}:${asset.gridWidth}x${asset.gridHeight}:${asset.palette.join(",")}:${asset.layers
    .map((layer) => `${layer.id}:${layer.visible ? 1 : 0}:${layer.frames.length}`)
    .join("|")}`;
}

export function invalidateSpriteCache(assetId?: string): void {
  if (!assetId) {
    canvases.clear();
    return;
  }
  for (const key of [...canvases.keys()]) {
    if (key.startsWith(`${assetId}:`)) canvases.delete(key);
  }
}

export function compositeFrame(asset: SpriteAsset, frameIndex: number): HTMLCanvasElement {
  const frame = Math.max(0, Math.min(frameIndex, (asset.layers[0]?.frames.length ?? 1) - 1));
  const key = `${assetKey(asset)}:${frame}:${frameFingerprint(asset, frame)}`;
  const hit = canvases.get(key);
  if (hit) return hit;

  const canvas = document.createElement("canvas");
  canvas.width = asset.gridWidth;
  canvas.height = asset.gridHeight;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D context unavailable");
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(asset.gridWidth, asset.gridHeight);
  for (const layer of asset.layers) {
    if (!layer.visible) continue;
    const pixels = layer.frames[frame] ?? layer.frames[0];
    if (!pixels) continue;
    for (let i = 0; i < pixels.length; i++) {
      const idx = pixels[i];
      if (!idx) continue;
      const [r, g, b] = hexToRgb(asset.palette[idx] ?? "#ff00ff");
      const o = i * 4;
      img.data[o] = r;
      img.data[o + 1] = g;
      img.data[o + 2] = b;
      img.data[o + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  canvases.set(key, canvas);
  return canvas;
}

function frameFingerprint(asset: SpriteAsset, frame: number): string {
  let hash = 2166136261;
  for (const layer of asset.layers) {
    const pixels = layer.frames[frame];
    if (!pixels) continue;
    for (let i = 0; i < pixels.length; i += 3) {
      hash ^= pixels[i];
      hash = Math.imul(hash, 16777619);
    }
  }
  return (hash >>> 0).toString(16);
}

export function tagByName(asset: SpriteAsset, name: string): AnimTag {
  return asset.tags.find((tag) => tag.name === name) ?? asset.tags[0] ?? { name: "idle", from: 0, to: 0, fps: 8, loop: true };
}

export function frameForTag(asset: SpriteAsset, tagName: string, time: number, forceFrame?: number): number {
  const tag = tagByName(asset, tagName);
  if (forceFrame != null) return Math.max(tag.from, Math.min(tag.to, forceFrame));
  const span = Math.max(1, tag.to - tag.from + 1);
  const raw = Math.floor(time * tag.fps);
  const local = tag.loop ? ((raw % span) + span) % span : Math.min(span - 1, raw);
  return tag.from + local;
}

export function drawSprite(
  ctx: CanvasRenderingContext2D,
  asset: SpriteAsset,
  frameIndex: number,
  x: number,
  y: number,
  flip = false,
): void {
  const sprite = compositeFrame(asset, frameIndex);
  const dx = Math.round(x);
  const dy = Math.round(y);
  if (!flip) {
    ctx.drawImage(sprite, dx, dy);
    return;
  }
  ctx.save();
  ctx.translate(dx + sprite.width, dy);
  ctx.scale(-1, 1);
  ctx.drawImage(sprite, 0, 0);
  ctx.restore();
}

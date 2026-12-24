import { characterById, type CharacterId } from "./characters";
import { TILE } from "./level";
import { BUF_H, BUF_W, CAM_Y, PAL, WORLD_PER_PIXEL, drawText, drawTextScaled, px, rect, textWidthScaled } from "./pixel";
import { drawSprite, frameForTag } from "./sprite/cache";
import { getBitmaps32, type SheetAtlas } from "./sprite/assets32";
import { getAsset, usesCustomArt } from "./sprite/store";

const VIEW_WORLD_W = BUF_W * WORLD_PER_PIXEL;
const TILE_ART = 32;
const GROUND_HORIZON = Math.round((13 * TILE - CAM_Y) / WORLD_PER_PIXEL);
const MIDGROUND_Y = GROUND_HORIZON - BUF_H;

function wx(worldX: number, camX: number): number {
  return (worldX - camX) / WORLD_PER_PIXEL;
}

function wy(worldY: number): number {
  return (worldY - CAM_Y) / WORLD_PER_PIXEL;
}

function drawWrapped(ctx: CanvasRenderingContext2D, image: CanvasImageSource, camX: number, factor: number, y: number): void {
  const width = "width" in image ? Number(image.width) : BUF_W;
  const scroll = (camX / WORLD_PER_PIXEL) * factor;
  let x = -(((scroll % width) + width) % width);
  while (x < BUF_W) {
    ctx.drawImage(image, Math.round(x), y);
    x += width;
  }
}

function drawSheetFrame(
  ctx: CanvasRenderingContext2D,
  atlas: SheetAtlas,
  frameIndex: number,
  x: number,
  y: number,
  flip = false,
): void {
  const frame = atlas.frames[Math.max(0, Math.min(frameIndex, atlas.frames.length - 1))];
  if (!frame) return;
  const dx = Math.round(x);
  const dy = Math.round(y);
  if (!flip) {
    ctx.drawImage(atlas.image, frame.x, frame.y, frame.w, frame.h, dx, dy, frame.w, frame.h);
    return;
  }
  ctx.save();
  ctx.translate(dx + frame.w, dy);
  ctx.scale(-1, 1);
  ctx.drawImage(atlas.image, frame.x, frame.y, frame.w, frame.h, 0, 0, frame.w, frame.h);
  ctx.restore();
}

function drawTile(ctx: CanvasRenderingContext2D, tile: number, x: number, y: number): void {
  const tiles = getBitmaps32()?.tiles;
  if (!tiles) {
    rect(ctx, x, y, TILE_ART, TILE_ART, tile === 0 ? PAL.cobble : PAL.stone);
    return;
  }
  ctx.drawImage(tiles, tile * TILE_ART, 0, TILE_ART, TILE_ART, Math.round(x), Math.round(y), TILE_ART, TILE_ART);
}

export function drawBackground(ctx: CanvasRenderingContext2D, camX: number, _time: number): void {
  const maps = getBitmaps32();
  if (!maps) {
    rect(ctx, 0, 0, BUF_W, BUF_H, PAL.sky1);
    return;
  }
  ctx.imageSmoothingEnabled = false;
  drawWrapped(ctx, maps.sky, camX, 0.1, 0);
  drawWrapped(ctx, maps.castle, camX, 0.25, 0);
  drawWrapped(ctx, maps.midground, camX, 0.5, MIDGROUND_Y);
}

export function drawTiles(ctx: CanvasRenderingContext2D, level: any, camX: number, _time: number): void {
  const x0 = Math.max(0, Math.floor(camX / TILE) - 1);
  const x1 = Math.min(level.cols - 1, Math.floor((camX + VIEW_WORLD_W) / TILE) + 1);
  for (let y = 0; y < level.rows; y++) {
    for (let x = x0; x <= x1; x++) {
      const ch = level.map[y][x];
      if (ch === "." || ch === "F") continue;
      const px0 = Math.round(wx(x * TILE, camX));
      const py0 = Math.round(wy(y * TILE));
      if (ch === "#") drawTile(ctx, y === 13 ? 0 : 1, px0, py0);
      else if (ch === "B" || ch === "S" || ch === "=") drawTile(ctx, 2, px0, py0);
      else if (ch === "?" || ch === "U") {
        const block = level.blocks[`${x},${y}`];
        const bump = block ? Math.round(block.bump / WORLD_PER_PIXEL) : 0;
        drawTile(ctx, 3, px0, py0 - bump);
        if (ch === "U" || block?.used) {
          ctx.save();
          ctx.globalAlpha = 0.35;
          rect(ctx, px0, py0 - bump, TILE_ART, TILE_ART, "#1a1014");
          ctx.restore();
        }
      }
    }
  }
}

export function drawFlagAndGate(ctx: CanvasRenderingContext2D, level: any, camX: number, time: number, flagSlide: number): void {
  const fx = Math.round(wx(level.flag.x, camX));
  const gateX = Math.round(wx(level.gate.x, camX));
  const ground = Math.round(wy(13 * TILE));

  rect(ctx, gateX, ground - 72, 84, 72, "#2a1c28");
  rect(ctx, gateX + 8, ground - 90, 68, 18, "#1a1018");
  rect(ctx, gateX + 32, ground - 42, 22, 42, "#0c080c");
  rect(ctx, gateX + 14, ground - 62, 6, 8, ((time * 5) | 0) % 2 ? PAL.lamp : "#c87828");
  rect(ctx, gateX + 64, ground - 62, 6, 8, ((time * 5) | 0) % 2 ? PAL.lamp : "#c87828");

  rect(ctx, fx, Math.round(wy(level.flag.y)), 3, Math.round(level.flag.h / WORLD_PER_PIXEL), "#e8d8b0");
  px(ctx, fx, Math.round(wy(level.flag.y)) - 1, "#f4ead0");
  const flagY = Math.round(wy(level.flag.y)) + 4 + Math.round(flagSlide / WORLD_PER_PIXEL);
  rect(ctx, fx + 3, flagY, 22, 4, "#c4122f");
  rect(ctx, fx + 3, flagY + 4, 18, 4, "#e4334c");
  rect(ctx, fx + 3, flagY + 8, 14, 4, "#8a1020");
}

export function drawPickup(ctx: CanvasRenderingContext2D, p: any, camX: number, time: number): void {
  if (p.taken) return;
  const x = Math.round(wx(p.x, camX));
  const y = Math.round(wy(p.y + Math.sin(time * 3 + p.bob) * 4));
  if (p.type === "health") {
    drawHeart(ctx, x - 6, y - 6, true);
    return;
  }
  if (usesCustomArt("blood-orb")) {
    const orb = getAsset("blood-orb");
    const frame = frameForTag(orb, "idle", time + p.bob);
    drawSprite(ctx, orb, frame, x - orb.gridWidth / 2, y - orb.gridHeight / 2);
  } else {
    drawTile(ctx, 4, x - 16, y - 16);
  }
  if (p.type === "relic") {
    px(ctx, x, y - 18, "#f3dc86");
    px(ctx, x - 1, y - 17, "#d4a43a");
    px(ctx, x + 1, y - 17, "#d4a43a");
  }
}

export function drawProjectile(ctx: CanvasRenderingContext2D, p: any, camX: number, time = 0): void {
  const x = Math.round(wx(p.x, camX));
  const y = Math.round(wy(p.y));
  if (p.kind === "water") {
    const maps = getBitmaps32();
    const flip = (p.facing ?? (p.vx < 0 ? -1 : 1)) < 0;
    if (maps) {
      const frame = Math.floor((p.anim ?? time) * 12) % 4;
      drawSheetFrame(ctx, maps.waterSpit, frame, x - 16, y - 16, flip);
      return;
    }
    rect(ctx, x - 8, y - 6, 16, 12, "#4ad4ff");
    return;
  }
  if (p.kind === "garlic") {
    rect(ctx, x - 3, y - 3, 6, 8, "#efe6c8");
    px(ctx, x, y - 5, "#6a8a3a");
    px(ctx, x - 2, y, "#c8b888");
  } else {
    rect(ctx, x - 7, y - 2, 14, 3, "#e6dcc8");
    px(ctx, x - 8, y, "#b0a48c");
    px(ctx, x + 7, y, "#b0a48c");
  }
}

export function drawEnemy(ctx: CanvasRenderingContext2D, e: any, camX: number, time: number): void {
  if (!e.alive) return;
  const x = Math.round(wx(e.x, camX));
  const y = Math.round(wy(e.y));
  const maps = getBitmaps32();
  if (e.type === "bat" || e.type === "gargoyle") {
    const facing = e.facing ?? (e.vx < 0 ? -1 : 1);
    const flip = facing < 0;
    if (!usesCustomArt("vampire-bat") && maps) {
      const frame = frameForTag(getAsset("vampire-bat"), "fly", time + e.t);
      drawSheetFrame(ctx, maps.bat, frame, x - 32, y - 32, flip);
      return;
    }
    const bat = getAsset("vampire-bat");
    const frame = frameForTag(bat, "fly", time + e.t);
    drawSprite(ctx, bat, frame, x - bat.gridWidth / 2, y - bat.gridHeight / 2, flip);
    return;
  }
  const facing = e.vx < 0 ? -1 : 1;
  const flip = facing > 0;
  if (!usesCustomArt("hooded-skeleton") && maps) {
    const frame = frameForTag(getAsset("hooded-skeleton"), "walk", time + e.id);
    drawSheetFrame(ctx, maps.skeleton, frame, x - 48, y - 94, flip);
    return;
  }
  const skel = getAsset("hooded-skeleton");
  const frame = frameForTag(skel, "walk", time + e.id);
  drawSprite(ctx, skel, frame, x - skel.gridWidth / 2, y - (skel.gridHeight - 2), flip);
}

function playerAtlas(character: CharacterId): SheetAtlas | null {
  const maps = getBitmaps32();
  if (!maps) return null;
  if (character === "werewolf") return maps.werewolf;
  if (character === "swampthing") return maps.swampthing;
  return maps.vampire;
}

function playerTag(p: any): { tag: string; time: number } {
  const def = characterById(p.character);
  if (p.biteT > 0) return { tag: def.attackTag, time: def.attackTime - p.biteT };
  if (p.invuln > 1.05) return { tag: "hurt", time: 1.25 - p.invuln };
  if (!p.grounded) return { tag: "jump", time: p.vy < 0 ? 0 : 1 };
  if (Math.abs(p.vx) > 12) return { tag: "walk", time: p.anim };
  return { tag: "idle", time: p.anim };
}

function playerFrame(p: any): number {
  const def = characterById(p.character);
  const asset = getAsset(def.spriteId);
  const pose = playerTag(p);
  if (pose.tag === "jump") {
    const tag = asset.tags.find((item) => item.name === "jump") ?? asset.tags[0];
    return p.vy < 0 ? tag.from : tag.to;
  }
  if (pose.tag === def.attackTag) {
    const tag = asset.tags.find((item) => item.name === def.attackTag) ?? asset.tags[0];
    const t = 1 - p.biteT / Math.max(0.01, def.attackTime);
    const span = Math.max(1, tag.to - tag.from + 1);
    return tag.from + Math.min(span - 1, Math.floor(t * span));
  }
  return frameForTag(asset, pose.tag, pose.time);
}

export function drawVampire(ctx: CanvasRenderingContext2D, p: any, camX: number, time: number): void {
  drawPlayer(ctx, p, camX, time);
}

export function drawPlayer(ctx: CanvasRenderingContext2D, p: any, camX: number, time: number): void {
  const x = Math.round(wx(p.x, camX));
  const y = Math.round(wy(p.y));
  if (p.invuln > 0 && ((time * 16) | 0) % 2 === 0) return;
  const def = characterById(p.character);
  const frame = playerFrame(p);
  const flip = p.facing < 0;
  const atlas = playerAtlas(def.id);
  if (!usesCustomArt(def.spriteId) && atlas) {
    drawSheetFrame(ctx, atlas, frame, x - 48, y - 94, flip);
    return;
  }
  const asset = getAsset(def.spriteId);
  drawSprite(ctx, asset, frame, x - asset.gridWidth / 2, y - (asset.gridHeight - 2), flip);
}

export function drawCharacterPreview(canvas: HTMLCanvasElement, character: CharacterId, time: number): void {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const def = characterById(character);
  const asset = getAsset(def.spriteId);
  const frame = frameForTag(asset, "idle", time);
  const atlas = playerAtlas(character);
  const scale = Math.max(1, Math.floor(Math.min(canvas.width, canvas.height) / 96));
  const dw = 96 * scale;
  const dh = 96 * scale;
  const dx = Math.round((canvas.width - dw) / 2);
  const dy = Math.round((canvas.height - dh) / 2);
  if (!usesCustomArt(def.spriteId) && atlas) {
    const src = atlas.frames[Math.max(0, Math.min(frame, atlas.frames.length - 1))];
    if (src) ctx.drawImage(atlas.image, src.x, src.y, src.w, src.h, dx, dy, dw, dh);
    return;
  }
  const tmp = document.createElement("canvas");
  tmp.width = asset.gridWidth;
  tmp.height = asset.gridHeight;
  const tctx = tmp.getContext("2d");
  if (!tctx) return;
  tctx.imageSmoothingEnabled = false;
  drawSprite(tctx, asset, frame, 0, 0);
  ctx.drawImage(tmp, 0, 0, asset.gridWidth, asset.gridHeight, dx, dy, asset.gridWidth * scale, asset.gridHeight * scale);
}

export function drawParticles(ctx: CanvasRenderingContext2D, particles: any[], camX: number): void {
  for (const p of particles) {
    const x = Math.round(wx(p.x, camX));
    const y = Math.round(wy(p.y));
    px(ctx, x, y, p.color);
    if (p.size > 2) {
      px(ctx, x + 1, y, p.color);
      px(ctx, x, y + 1, p.color);
    }
  }
}

export function drawFloaters(ctx: CanvasRenderingContext2D, floaters: any[], camX: number): void {
  for (const f of floaters) {
    drawText(ctx, f.text, Math.round(wx(f.x, camX)) - 8, Math.round(wy(f.y)), f.color, PAL.ink);
  }
}

function drawHeart(ctx: CanvasRenderingContext2D, x: number, y: number, on: boolean): void {
  const fill = on ? "#e23b2c" : "#3a1018";
  const hi = on ? "#ff7a8c" : "#5a2030";
  const rows = ["01100110", "11111111", "11111111", "01111110", "00111100", "00011000"];
  for (let gy = 0; gy < rows.length; gy++) {
    for (let gx = 0; gx < 8; gx++) {
      if (rows[gy][gx] === "1") {
        rect(ctx, x + gx * 2, y + gy * 2, 2, 2, gy < 2 ? hi : fill);
      }
    }
  }
  px(ctx, x + 3, y + 3, on ? "#ffd0d6" : "#4a1820");
}

export function drawHud(ctx: CanvasRenderingContext2D, game: any): void {
  for (let i = 0; i < 3; i++) drawHeart(ctx, 8 + i * 20, 8, i < game.health);
  drawHeart(ctx, 8, 28, true);
  rect(ctx, 28, 32, 72, 8, PAL.ink);
  rect(ctx, 30, 34, 68, 4, "#3a1018");
  const cooldown = characterById(game.character).cooldown;
  const fill = Math.round(68 * (game.player?.biteCd > 0 ? 1 - game.player.biteCd / cooldown : 1));
  for (let i = 0; i < fill; i++) rect(ctx, 30 + i, 34, 1, 4, i % 3 === 0 ? "#ffb03a" : "#e4334c");

  const score = String(game.score).padStart(6, "0");
  drawTextScaled(ctx, score, 78, 10, 2, PAL.white, PAL.ink);

  const title = "STAGE 1: MOONLIT COURTYARD";
  drawTextScaled(ctx, title, Math.round((BUF_W - textWidthScaled(title)) / 2), 36, 2, PAL.white, PAL.ink);

  if (game.combo > 1) drawTextScaled(ctx, `COMBO X${game.combo}`, 8, 56, 2, "#ffb0c0", PAL.ink);
}

export { BUF_H, BUF_W, VIEW_WORLD_W };

import { PixelGrid } from "./paint";
import {
  BAT_PALETTE,
  ORB_PALETTE,
  SKELETON_PALETTE,
  SNES_GOTHIC,
  VAMPIRE_PALETTE,
} from "./palettes";
import type { AnimTag, SpriteAsset, SpriteRole } from "./types";

const V = {
  ink: "#0b0710",
  hair: "#1a1422",
  hairHi: "#3c3450",
  streak: "#eef3f8",
  skin: "#b7d6ea",
  skinSh: "#6f9bb6",
  skinHi: "#e7f6fd",
  eyeR: "#e23b2c",
  eyeY: "#f2c63c",
  fang: "#f7f3ea",
  cape: "#16121c",
  capeHi: "#322a3c",
  lining: "#c01830",
  liningHi: "#f04a62",
  boot: "#2a2230",
};

interface VampPose {
  bob?: number;
  sway?: number;
  step?: number | null;
  air?: "jump" | "fall" | null;
  bite?: number | null;
  hurt?: boolean;
}

function drawBoot(g: PixelGrid, x: number, y: number, lift: number): void {
  g.set(x, y, V.boot);
  g.set(x + 1, y, V.boot);
  g.set(x + 2, y, V.boot);
  g.set(x, y + 1, V.boot);
  g.set(x + 1, y + 1, V.capeHi);
  g.set(x + 2, y + 1, V.boot);
  g.set(x - 1, y + 2, V.ink);
  g.set(x, y + 2, V.boot);
  g.set(x + 1, y + 2, V.boot);
  g.set(x + 2, y + 2, V.boot);
  g.set(x + 3, y + 2, V.boot);
  if (!lift) {
    g.set(x, y - 1, V.boot);
    g.set(x + 1, y - 1, V.boot);
  }
}

export function paintVampire(pose: VampPose = {}): PixelGrid {
  const { bob = 0, sway = 0, step = null, air = null, bite = null, hurt = false } = pose;
  const body = new PixelGrid(32, 32);
  const yb = bob ? -1 : 0;
  const lean = bite == null ? 0 : bite === 0 ? -1 : bite >= 2 ? 2 : 1;

  const capeTop = 14 + yb;
  const flare = air === "fall" ? 5 : air === "jump" ? 3 : step != null ? 3 : 1;
  for (let y = capeTop; y <= 28; y++) {
    const t = (y - capeTop) / 14;
    const left = 4 - flare + Math.round(sway) - Math.round(t * (2 + flare));
    const right = 16 + lean + Math.round(t * 2);
    for (let x = left; x <= right; x++) {
      const edge = x === left || x === right || y === 28;
      body.set(x, y, edge ? V.ink : (x + y) % 7 === 0 ? V.capeHi : V.cape);
    }
    if (y > capeTop + 1 && y < 27) {
      body.set(left + 1, y, V.lining);
      body.set(left + 2, y, y % 2 ? V.liningHi : V.lining);
    }
  }

  const feetY = 29;
  let lx = 12;
  let rx = 18;
  let ll = 0;
  let rl = 0;
  if (step != null) {
    const stride = [
      [-2, 2, 0, 1],
      [0, 0, 1, 0],
      [2, -2, 1, 0],
      [0, 0, 0, 1],
    ][step];
    lx += stride[0];
    rx += stride[1];
    ll = stride[2];
    rl = stride[3];
  } else if (air === "jump") {
    lx = 13;
    rx = 18;
    ll = 3;
    rl = 2;
  } else if (air === "fall") {
    lx = 11;
    rx = 19;
  }
  drawBoot(body, lx + lean, feetY - ll, ll);
  drawBoot(body, rx + lean, feetY - rl, rl);

  const tx = 12 + lean;
  const ty = 16 + yb;
  for (let y = ty; y < ty + 10; y++) {
    for (let x = tx; x < tx + 10; x++) body.set(x, y, V.cape);
  }
  body.set(tx + 2, ty + 1, V.capeHi);
  body.set(tx + 3, ty + 1, V.capeHi);

  if (bite != null && bite >= 1) {
    for (let i = 0; i < 5; i++) {
      body.set(tx + 10 + i, ty + 3, V.ink);
      body.set(tx + 10 + i, ty + 4, V.skin);
      body.set(tx + 10 + i, ty + 5, V.skinSh);
    }
  } else {
    const swing = step == null ? 0 : step % 2 === 0 ? 1 : -1;
    body.set(tx - 1, ty + 3 + swing, V.ink);
    body.set(tx - 1, ty + 4 + swing, V.skin);
    body.set(tx + 10, ty + 3 - swing, V.ink);
    body.set(tx + 10, ty + 4 - swing, V.skin);
  }

  for (let y = ty; y < ty + 6; y++) {
    body.set(tx + 4, y, V.lining);
    body.set(tx + 5, y, y % 2 ? V.liningHi : V.lining);
    body.set(tx + 6, y, V.lining);
  }
  body.set(tx + 4, ty + 2, V.eyeY);
  body.set(tx + 5, ty + 2, V.fang);
  body.set(tx + 6, ty + 2, V.eyeY);
  body.set(tx + 5, ty + 3, V.eyeY);

  for (let y = ty - 3; y < ty + 4; y++) {
    body.set(tx - 1, y, V.cape);
    body.set(tx, y, V.lining);
    body.set(tx + 9, y, V.lining);
    body.set(tx + 10, y, V.cape);
  }

  const hx = 16 + lean;
  const hy = 10 + yb + (hurt ? 1 : 0);
  body.fillEllipse(hx, hy + 1, 7.4, 7.2, V.skin);
  for (let y = hy - 1; y <= hy + 8; y++) {
    for (let x = hx + 3; x <= hx + 8; x++) {
      if (body.get(x, y) === V.skin) body.set(x, y, V.skinSh);
    }
  }
  body.fillEllipse(hx - 2, hy - 1, 3.2, 2.2, V.skinHi);
  body.set(hx - 4, hy + 2, V.skinHi);

  body.set(hx - 8, hy, V.skin);
  body.set(hx - 8, hy + 1, V.skin);
  body.set(hx - 8, hy + 2, V.skinSh);
  body.set(hx - 9, hy + 1, V.skin);
  body.set(hx - 7, hy - 1, V.skinHi);
  body.set(hx - 7, hy + 3, V.skinSh);

  for (let y = hy - 8; y <= hy + 1; y++) {
    for (let x = hx - 8; x <= hx + 7; x++) {
      const dx = (x - (hx - 0.5)) / 7.6;
      const dy = (y - (hy - 3)) / 5.4;
      if (dx * dx + dy * dy <= 1.02 && y <= hy - 2) body.set(x, y, V.hair);
    }
  }
  for (let y = hy - 3; y <= hy + 2; y++) {
    body.set(hx - 7, y, V.hair);
    body.set(hx + 6, y, V.hair);
    body.set(hx + 7, y - 1, V.hair);
  }
  body.set(hx - 2, hy - 7, V.hairHi);
  body.set(hx - 1, hy - 7, V.hairHi);
  body.set(hx, hy - 6, V.hairHi);
  body.set(hx + 1, hy - 6, V.hairHi);
  body.set(hx - 1, hy - 2, V.hair);
  body.set(hx, hy - 2, V.hair);
  body.set(hx + 1, hy - 2, V.hair);
  body.set(hx, hy - 1, V.hair);
  body.set(hx, hy, V.hair);
  body.set(hx - 6, hy - 5, V.streak);
  body.set(hx - 7, hy - 4, V.streak);
  body.set(hx - 6, hy - 4, V.streak);
  body.set(hx - 6, hy - 3, V.streak);
  body.set(hx - 5, hy - 2, V.streak);
  body.set(hx - 5, hy - 1, V.streak);

  const glow = bite != null && bite >= 1;
  const ey = hy + 2;
  for (const ex of [hx - 4, hx + 1]) {
    body.set(ex, ey, V.ink);
    body.set(ex + 1, ey, V.ink);
    body.set(ex + 2, ey, V.ink);
    body.set(ex + 3, ey, V.ink);
    body.set(ex, ey + 1, V.ink);
    body.set(ex + 1, ey + 1, glow ? V.fang : V.eyeY);
    body.set(ex + 2, ey + 1, glow ? V.liningHi : V.eyeR);
    body.set(ex + 3, ey + 1, V.ink);
    body.set(ex, ey + 2, V.ink);
    body.set(ex + 1, ey + 2, V.eyeR);
    body.set(ex + 2, ey + 2, V.ink);
    body.set(ex + 3, ey + 2, V.ink);
  }
  body.set(hx - 4, ey - 1, V.hair);
  body.set(hx - 3, ey - 1, V.hair);
  body.set(hx + 2, ey - 1, V.hair);
  body.set(hx + 3, ey - 1, V.hair);

  if (bite != null && bite >= 2) {
    body.set(hx, hy + 6, V.lining);
    body.set(hx + 1, hy + 6, V.lining);
    body.set(hx + 2, hy + 6, V.lining);
    body.set(hx + 3, hy + 6, V.lining);
    body.set(hx + 1, hy + 7, V.fang);
    body.set(hx + 3, hy + 7, V.fang);
    body.set(hx + 1, hy + 8, V.fang);
    body.set(hx + 3, hy + 8, V.fang);
  } else {
    body.set(hx + 1, hy + 6, V.skinSh);
    body.set(hx + 2, hy + 6, V.skinSh);
    body.set(hx + 1, hy + 7, V.fang);
    body.set(hx + 3, hy + 7, V.fang);
  }

  const out = new PixelGrid(32, 32);
  out.stampFrom(body, V.ink);
  if (bite != null && bite >= 1) {
    const reach = bite === 1 ? 6 : bite === 2 ? 10 : 8;
    for (let i = 0; i < reach; i++) {
      const sx = 22 + lean + i;
      const sy = 16 + yb + Math.round(Math.sin(i * 0.55) * 3);
      out.set(sx, sy, i % 2 ? V.liningHi : V.fang);
      out.set(sx, sy + 1, V.lining);
      if (i % 3 === 0) out.set(sx, sy - 2, V.liningHi);
    }
  }
  return out;
}

const S = {
  ink: "#0b0710",
  hoodDk: "#2a1438",
  hood: "#5a2a78",
  hoodHi: "#8a4aaa",
  bone: "#e6dcc8",
  boneSh: "#b0a48c",
  eye: "#ff4a3a",
  steel: "#c5d0dc",
  steelDk: "#6a7684",
  wood: "#3a2418",
  flame: "#ffb03a",
  flameHi: "#ffe08a",
  flameDk: "#d45418",
  white: "#f4efe6",
  cloakDk: "#4a3040",
};

export function paintSkeleton(step: number, flame: number): PixelGrid {
  const g = new PixelGrid(32, 32);
  const bob = step % 2;
  g.fillEllipse(15, 8 + bob, 8.4, 7.6, S.hood);
  g.fillEllipse(13, 6 + bob, 4.2, 3.1, S.hoodHi);
  for (let y = 11 + bob; y <= 16 + bob; y++) {
    for (let x = 9; x <= 21; x++) if (g.get(x, y) === S.hood) g.set(x, y, y > 13 + bob ? S.hoodDk : S.hood);
  }
  g.fillEllipse(15, 12 + bob, 5.4, 5.2, S.bone);
  g.fillEllipse(14, 11 + bob, 2.2, 1.6, S.white);
  g.set(12, 11 + bob, S.eye);
  g.set(13, 11 + bob, S.eye);
  g.set(17, 11 + bob, S.eye);
  g.set(18, 11 + bob, S.eye);
  g.set(12, 12 + bob, S.ink);
  g.set(17, 12 + bob, S.ink);
  g.set(15, 13 + bob, S.boneSh);
  g.set(14, 15 + bob, S.ink);
  g.set(15, 15 + bob, S.ink);
  g.set(16, 15 + bob, S.ink);
  g.set(15, 16 + bob, S.boneSh);

  for (let y = 17; y <= 26; y++) {
    const spread = 7 + Math.floor((y - 17) / 3);
    for (let x = 15 - spread; x <= 15 + spread; x++) {
      const edge = x === 15 - spread || x === 15 + spread;
      g.set(x, y, edge ? S.hoodDk : (x + y) % 4 === 0 ? S.hoodHi : S.hood);
    }
  }
  g.set(12, 19, S.hoodHi);
  g.set(13, 20, S.hoodHi);

  const left = step === 0 || step === 3 ? 12 : 14;
  const right = step === 1 || step === 2 ? 19 : 17;
  const liftL = step === 1 ? 1 : 0;
  const liftR = step === 3 ? 1 : 0;
  for (const [x, lift] of [
    [left, liftL],
    [right, liftR],
  ] as const) {
    g.set(x, 26 - lift, S.bone);
    g.set(x, 27 - lift, S.boneSh);
    g.set(x, 28 - lift, S.bone);
    g.set(x - 1, 29, S.ink);
    g.set(x, 29, S.bone);
    g.set(x + 1, 29, S.boneSh);
  }

  // torch
  g.set(23, 18, S.wood);
  g.set(23, 19, S.wood);
  g.set(23, 20, S.wood);
  g.set(23, 21, S.wood);
  const fy = 15 - (flame % 2);
  g.set(23, fy, S.flameHi);
  g.set(22, fy + 1, S.flame);
  g.set(23, fy + 1, S.flameHi);
  g.set(24, fy + 1, S.flame);
  g.set(23, fy + 2, S.flameDk);
  g.set(22, fy + 2, S.flame);

  // sword
  g.set(8, 18, S.steel);
  g.set(8, 19, S.steel);
  g.set(8, 20, S.steel);
  g.set(8, 21, S.steelDk);
  g.set(7, 22, S.flameHi);
  g.set(8, 22, S.white);
  g.set(9, 22, S.flameHi);

  const out = new PixelGrid(32, 32);
  out.stampFrom(g, S.ink);
  return out;
}

const B = {
  ink: "#0b0710",
  dk: "#1a1020",
  body: "#2a1830",
  wing: "#3a2048",
  wingHi: "#6a3a78",
  vein: "#8a5a98",
  eye: "#ff3a3a",
  fang: "#f4efe6",
};

export function paintBat(frame: number): PixelGrid {
  const g = new PixelGrid(32, 32);
  const flap = [0, 1, 2, 1][frame] ?? 0;
  const wingY = 10 + flap * 3;
  const tip = 8 - flap * 2;

  const wing = (dir: number) => {
    for (let i = 0; i < 12; i++) {
      const x = 16 + dir * (4 + i);
      const y = wingY + Math.round(Math.sin(i * 0.5) * (2 + flap));
      const scallop = i % 3 === 2 ? 1 : 0;
      g.set(x, y, B.wingHi);
      g.set(x, y + 1, B.wing);
      g.set(x, y + 2, B.wing);
      g.set(x, y + 3 + scallop, B.dk);
      g.set(x, y + 4 + scallop, B.wing);
      if (i % 2 === 0) g.set(x, y + 2, B.vein);
    }
    g.set(16 + dir * 15, tip + 7, B.wingHi);
    g.set(16 + dir * 14, tip + 9, B.dk);
  };
  wing(-1);
  wing(1);

  g.fillEllipse(16, 16, 5.2, 5.4, B.body);
  g.set(14, 15, B.eye);
  g.set(18, 15, B.eye);
  g.set(15, 18, B.fang);
  g.set(17, 18, B.fang);
  g.set(13, 11, B.body);
  g.set(13, 10, B.ink);
  g.set(19, 11, B.body);
  g.set(19, 10, B.ink);
  g.fillEllipse(16, 14, 2.2, 1.4, B.wingHi);

  const out = new PixelGrid(32, 32);
  out.stampFrom(g, B.ink);
  return out;
}

export function paintOrb(frame: number): PixelGrid {
  const g = new PixelGrid(16, 16);
  const pulse = frame % 2;
  g.fillEllipse(8, 8, 5.4 + pulse * 0.3, 6.2, "#e0223c");
  g.fillEllipse(7, 7, 3.2, 3.4, "#ff7a8c");
  g.set(6, 5, "#fff4f6");
  g.set(7, 5, "#ffd0d6");
  g.set(5, 6, "#ffd0d6");
  g.set(9, 10, "#7a1020");
  g.set(10, 9, "#c01830");
  g.set(8, 12, "#7a1020");
  g.set(4, 8, "#8a1020");
  g.set(12, 8, "#8a1020");
  if (pulse) {
    g.set(2, 4, "#ffe08a");
    g.set(13, 11, "#f2c63c");
  }
  const out = new PixelGrid(16, 16);
  out.stampFrom(g, "#0b0710");
  return out;
}

interface RosterLook {
  skin: string;
  skinSh: string;
  hair: string;
  hairHi: string;
  cloth: string;
  clothHi: string;
  accent: string;
  eye: string;
  extra?: "bolts" | "snout" | "pumpkin" | "moss" | "wrap" | "hat" | "skull" | "bride";
}

function paintRoster(look: RosterLook, bob: number): PixelGrid {
  const g = new PixelGrid(32, 32);
  const yb = bob ? -1 : 0;
  const ink = "#0b0710";
  g.fillEllipse(16, 11 + yb, 7.2, 7, look.skin);
  for (let y = 10 + yb; y <= 17 + yb; y++) {
    for (let x = 18; x <= 23; x++) if (g.get(x, y) === look.skin) g.set(x, y, look.skinSh);
  }
  if (look.extra !== "pumpkin" && look.extra !== "skull") {
    for (let y = 3 + yb; y <= 9 + yb; y++) {
      for (let x = 9; x <= 23; x++) {
        const dx = (x - 16) / 7.4;
        const dy = (y - (8 + yb)) / 5.2;
        if (dx * dx + dy * dy <= 1) g.set(x, y, look.hair);
      }
    }
    g.set(13, 5 + yb, look.hairHi);
    g.set(14, 5 + yb, look.hairHi);
  }
  if (look.extra === "pumpkin") {
    g.fillEllipse(16, 11 + yb, 8, 7.4, look.accent);
    g.set(13, 10 + yb, ink);
    g.set(19, 10 + yb, ink);
    g.set(14, 14 + yb, ink);
    g.set(16, 15 + yb, ink);
    g.set(18, 14 + yb, ink);
    g.set(16, 4 + yb, "#3d6a38");
  }
  if (look.extra === "skull") {
    g.fillEllipse(16, 11 + yb, 6.4, 6.2, "#e6dcc8");
    g.set(13, 10 + yb, ink);
    g.set(18, 10 + yb, ink);
    g.set(15, 14 + yb, ink);
    g.set(16, 14 + yb, ink);
  }
  if (look.extra === "snout") {
    g.fillEllipse(20, 13 + yb, 3.2, 2.2, look.skinSh);
    g.set(22, 13 + yb, ink);
    g.set(12, 5 + yb, look.hair);
    g.set(20, 5 + yb, look.hair);
  }
  if (look.extra !== "skull" && look.extra !== "pumpkin") {
    g.set(13, 11 + yb, look.eye);
    g.set(14, 11 + yb, ink);
    g.set(18, 11 + yb, look.eye);
    g.set(19, 11 + yb, ink);
    g.set(16, 15 + yb, look.skinSh);
  }
  if (look.extra === "bolts") {
    g.set(9, 14 + yb, "#c5d0dc");
    g.set(23, 14 + yb, "#c5d0dc");
  }
  if (look.extra === "bride") {
    g.set(10, 6 + yb, "#eef3f8");
    g.set(10, 7 + yb, "#eef3f8");
    g.set(11, 8 + yb, "#eef3f8");
  }
  if (look.extra === "hat") {
    for (let y = 2 + yb; y <= 7 + yb; y++) g.set(16, y, look.hair);
    for (let x = 10; x <= 22; x++) g.set(x, 8 + yb, look.hair);
  }
  if (look.extra === "wrap") {
    for (let y = 8 + yb; y <= 16 + yb; y++) {
      g.set(11, y, "#e6dcc8");
      g.set(21, y, "#b0a48c");
    }
  }
  for (let y = 18; y <= 26; y++) {
    for (let x = 11; x <= 21; x++) g.set(x, y, y % 3 === 0 ? look.clothHi : look.cloth);
  }
  if (look.extra === "moss") {
    g.set(12, 20, "#3d6a38");
    g.set(19, 23, "#3d6a38");
  }
  g.set(13, 27, look.cloth);
  g.set(14, 28, ink);
  g.set(18, 27, look.cloth);
  g.set(19, 28, ink);
  g.set(13, 29, look.clothHi);
  g.set(18, 29, look.clothHi);
  const out = new PixelGrid(32, 32);
  out.stampFrom(g, ink);
  return out;
}

function layerFrom(frames: Uint8Array[], name = "Body") {
  return [{ id: "body", name, visible: true, frames }];
}

function asset(
  id: string,
  name: string,
  role: SpriteRole,
  w: number,
  h: number,
  palette: string[],
  frames: Uint8Array[],
  tags: AnimTag[],
): SpriteAsset {
  return { id, name, role, gridWidth: w, gridHeight: h, palette: [...palette], layers: layerFrom(frames), tags };
}

export function buildDefaultPackAssets(): SpriteAsset[] {
  const vampFrames = [
    paintVampire({ bob: 0, sway: 0 }),
    paintVampire({ bob: 1, sway: 1 }),
    paintVampire({ bob: 0, sway: -1 }),
    paintVampire({ bob: 1, sway: 0 }),
    paintVampire({ step: 0 }),
    paintVampire({ step: 1 }),
    paintVampire({ step: 2 }),
    paintVampire({ step: 3 }),
    paintVampire({ air: "jump" }),
    paintVampire({ air: "fall" }),
    paintVampire({ bite: 0 }),
    paintVampire({ bite: 1 }),
    paintVampire({ bite: 2 }),
    paintVampire({ bite: 3 }),
    paintVampire({ hurt: true, sway: -1 }),
    paintVampire({ hurt: true, bob: 1, sway: 1 }),
  ].map((grid) => grid.toIndexed(VAMPIRE_PALETTE));

  const skeletonFrames = [0, 1, 2, 3].map((step) => paintSkeleton(step, step).toIndexed(SKELETON_PALETTE));
  const batFrames = [0, 1, 2, 3].map((frame) => paintBat(frame).toIndexed(BAT_PALETTE));
  const orbFrames = [0, 1, 2, 3].map((frame) => paintOrb(frame).toIndexed(ORB_PALETTE));

  const roster: Array<[string, string, RosterLook]> = [
    ["frankenstein", "Frankenstein", { skin: "#7aaa62", skinSh: "#4e7a40", hair: "#1a1422", hairHi: "#3c3450", cloth: "#2a2432", clothHi: "#4a4058", accent: "#c5d0dc", eye: "#f2c63c", extra: "bolts" }],
    ["bride", "Bride", { skin: "#d7e7c8", skinSh: "#9bb48a", hair: "#1a1422", hairHi: "#3c3450", cloth: "#e8e0d4", clothHi: "#f7f3ea", accent: "#c01830", eye: "#e23b2c", extra: "bride" }],
    ["zombie", "Zombie", { skin: "#8aa070", skinSh: "#5e704c", hair: "#3a3020", hairHi: "#5a4a30", cloth: "#3a4a38", clothHi: "#5a6a48", accent: "#c01830", eye: "#f2c63c" }],
    ["skeleton", "Skeleton", { skin: "#e6dcc8", skinSh: "#b0a48c", hair: "#e6dcc8", hairHi: "#f7f3ea", cloth: "#d8d0c0", clothHi: "#f4efe6", accent: "#ff4a3a", eye: "#ff4a3a", extra: "skull" }],
    ["werewolf", "Werewolf", { skin: "#8a6238", skinSh: "#5a3c20", hair: "#3a2414", hairHi: "#6a4424", cloth: "#3a2a20", clothHi: "#5a4030", accent: "#e23b2c", eye: "#f2c63c", extra: "snout" }],
    ["pumpkinhead", "Pumpkinhead", { skin: "#e07820", skinSh: "#a04810", hair: "#3d6a38", hairHi: "#5a8a48", cloth: "#3a2418", clothHi: "#5a3820", accent: "#e07820", eye: "#1a0808", extra: "pumpkin" }],
    ["swamp-thing", "Swamp Thing", { skin: "#3d6a38", skinSh: "#2a4a28", hair: "#2a3a20", hairHi: "#4a6a30", cloth: "#2a4030", clothHi: "#3d6a38", accent: "#8aaa48", eye: "#f2c63c", extra: "moss" }],
    ["character-9", "Character 9", { skin: "#d8d0c0", skinSh: "#a09888", hair: "#c8c0b0", hairHi: "#efe6d4", cloth: "#c8c0b0", clothHi: "#efe6d4", accent: "#6a5080", eye: "#1a1422", extra: "wrap" }],
    ["character-10", "Character 10", { skin: "#c8b0d8", skinSh: "#8a70a0", hair: "#2a1838", hairHi: "#5a3870", cloth: "#3a1850", clothHi: "#6a3080", accent: "#f2c63c", eye: "#f2c63c", extra: "hat" }],
  ];

  const rosterAssets = roster.map(([id, name, look]) => {
    const palette = [...SNES_GOTHIC];
    // stamp roster colors into unused-looking slots by nearest later; bake with a dedicated palette
    const custom = [
      "#00000000",
      "#0b0710",
      look.hair,
      look.hairHi,
      look.skin,
      look.skinSh,
      look.cloth,
      look.clothHi,
      look.accent,
      look.eye,
      "#f7f3ea",
      "#e6dcc8",
      "#b0a48c",
      "#c5d0dc",
      "#3d6a38",
      "#eef3f8",
    ];
    void palette;
    const frames = [paintRoster(look, 0), paintRoster(look, 1)].map((grid) => grid.toIndexed(custom));
    return asset(id, name, "enemy", 32, 32, custom, frames, [
      { name: "idle", from: 0, to: 1, fps: 6, loop: true },
      { name: "walk", from: 0, to: 1, fps: 8, loop: true },
      { name: "hurt", from: 1, to: 1, fps: 8, loop: false },
    ]);
  });

  return [
    asset("vampire", "Vampire", "player", 32, 32, VAMPIRE_PALETTE, vampFrames, [
      { name: "idle", from: 0, to: 3, fps: 6, loop: true },
      { name: "walk", from: 4, to: 7, fps: 10, loop: true },
      { name: "jump", from: 8, to: 9, fps: 8, loop: false },
      { name: "bite", from: 10, to: 13, fps: 12, loop: false },
      { name: "hurt", from: 14, to: 15, fps: 8, loop: true },
    ]),
    ...rosterAssets,
    asset("hooded-skeleton", "Hooded Skeleton", "enemy", 32, 32, SKELETON_PALETTE, skeletonFrames, [
      { name: "walk", from: 0, to: 3, fps: 8, loop: true },
      { name: "idle", from: 0, to: 0, fps: 6, loop: true },
      { name: "hurt", from: 2, to: 2, fps: 8, loop: false },
    ]),
    asset("vampire-bat", "Vampire Bat", "enemy", 32, 32, BAT_PALETTE, batFrames, [
      { name: "fly", from: 0, to: 3, fps: 10, loop: true },
      { name: "idle", from: 0, to: 3, fps: 8, loop: true },
      { name: "hurt", from: 1, to: 1, fps: 8, loop: false },
    ]),
    asset("blood-orb", "Blood Orb", "pickup", 16, 16, ORB_PALETTE, orbFrames, [
      { name: "idle", from: 0, to: 3, fps: 8, loop: true },
    ]),
  ];
}

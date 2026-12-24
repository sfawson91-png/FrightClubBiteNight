export const TILE = 48;
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const ROWS = 15;

const SOLID = new Set<string>(["#", "B", "?", "U", "S"]);
const ONE_WAY = new Set<string>(["="]);

export function isSolid(ch: string) {
  return SOLID.has(ch);
}

export function isOneWay(ch: string) {
  return ONE_WAY.has(ch);
}

function blank(cols: number): string[][] {
  return Array.from({ length: ROWS }, () => Array(cols).fill("."));
}

function fillGround(map: string[][], x0: number, x1: number) {
  for (let x = x0; x <= x1; x++) {
    map[13][x] = "#";
    map[14][x] = "#";
  }
}

function put(map: string[][], x: number, y: number, ch: string) {
  map[y][x] = ch;
}

function row(map: string[][], x: number, y: number, w: number, ch: string) {
  for (let i = 0; i < w; i++) map[y][x + i] = ch;
}

export function buildLevel(): any {
  const cols = 108;
  const map = blank(cols);

  // 1. Graveyard gate — teach run, hop, first mystery block.
  fillGround(map, 0, 16);
  put(map, 6, 9, "?");
  put(map, 9, 9, "B");
  put(map, 10, 9, "?");
  put(map, 11, 9, "B");

  // 2. First readable pit.
  fillGround(map, 20, 31);
  put(map, 23, 9, "?");
  row(map, 26, 10, 3, "=");

  // 3. Brick stair climb with a high relic line.
  fillGround(map, 34, 46);
  put(map, 36, 12, "B");
  put(map, 37, 12, "B");
  put(map, 37, 11, "B");
  put(map, 38, 12, "B");
  put(map, 38, 11, "B");
  put(map, 38, 10, "B");
  put(map, 39, 12, "B");
  put(map, 39, 11, "B");
  put(map, 39, 10, "B");
  put(map, 39, 9, "B");
  row(map, 42, 8, 3, "=");
  put(map, 44, 9, "?");

  // 4. Floating cluster over a wider gap.
  fillGround(map, 51, 58);
  row(map, 47, 11, 2, "=");
  row(map, 49, 9, 2, "=");
  put(map, 54, 9, "B");
  put(map, 55, 9, "?");
  put(map, 56, 9, "B");

  // 5. Village lane — patrols, garlic, bones.
  fillGround(map, 62, 74);
  put(map, 65, 9, "?");
  put(map, 68, 9, "B");
  put(map, 69, 9, "?");
  row(map, 71, 11, 3, "B");

  // 6. Crypt approach pit.
  fillGround(map, 78, 84);
  row(map, 75, 10, 2, "=");
  row(map, 77, 8, 2, "=");

  // 7. Finale stairs into the flag and mansion crypt gate.
  fillGround(map, 85, 107);
  for (let i = 0; i < 5; i++) {
    for (let h = 0; h <= i; h++) put(map, 86 + i, 12 - h, "S");
  }
  put(map, 96, 12, "F");

  const blocks: Record<string, { used: boolean; bump: number; loot: string }> = {};
  const loot: Record<string, string> = {
    "6,9": "blood",
    "10,9": "blood",
    "23,9": "blood",
    "44,9": "health",
    "55,9": "blood",
    "65,9": "health",
    "69,9": "blood",
  };

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < cols; x++) {
      if (map[y][x] === "?") {
        blocks[`${x},${y}`] = { used: false, bump: 0, loot: loot[`${x},${y}`] || "blood" };
      }
    }
  }

  const pickups = [
    { type: "blood", x: 9.5 * TILE, y: 11.2 * TILE },
    { type: "blood", x: 18.2 * TILE, y: 11.4 * TILE },
    { type: "blood", x: 27.2 * TILE, y: 8.4 * TILE },
    { type: "relic", x: 43.2 * TILE, y: 6.4 * TILE },
    { type: "blood", x: 48.1 * TILE, y: 9.3 * TILE },
    { type: "blood", x: 49.6 * TILE, y: 7.3 * TILE },
    { type: "blood", x: 60.2 * TILE, y: 11.5 * TILE },
    { type: "relic", x: 72.4 * TILE, y: 9.2 * TILE },
    { type: "blood", x: 76.1 * TILE, y: 8.3 * TILE },
    { type: "blood", x: 81.5 * TILE, y: 11.4 * TILE },
    { type: "blood", x: 88.2 * TILE, y: 8.2 * TILE },
    { type: "relic", x: 93.4 * TILE, y: 10.4 * TILE },
  ].map((p, i) => ({ ...p, id: i, taken: false, bob: Math.random() * Math.PI * 2 }));

  const enemies = [
    { type: "villager", x: 13 * TILE, y: 13 * TILE, min: 12 * TILE, max: 16 * TILE, dir: -1 },
    { type: "bat", x: 28 * TILE, y: 7.2 * TILE, originX: 28 * TILE, originY: 7.2 * TILE, range: 90 },
    { type: "villager", x: 40 * TILE, y: 13 * TILE, min: 35 * TILE, max: 45 * TILE, dir: 1, garlic: true },
    { type: "skeleton", x: 54 * TILE, y: 13 * TILE, min: 52 * TILE, max: 57.5 * TILE, dir: -1 },
    { type: "bat", x: 60 * TILE, y: 6.6 * TILE, originX: 60 * TILE, originY: 6.6 * TILE, range: 110 },
    { type: "gargoyle", x: 70 * TILE, y: 5.8 * TILE, originX: 70 * TILE, originY: 5.8 * TILE, range: 130 },
    { type: "skeleton", x: 81 * TILE, y: 13 * TILE, min: 78.5 * TILE, max: 83.5 * TILE, dir: 1 },
    { type: "villager", x: 92 * TILE, y: 13 * TILE, min: 91 * TILE, max: 95 * TILE, dir: -1, garlic: true },
  ].map((e, i) => ({
    ...e,
    id: i,
    w: e.type === "bat" || e.type === "gargoyle" ? 52 : 44,
    h: e.type === "bat" ? 36 : e.type === "gargoyle" ? 42 : 82,
    vx: e.dir ? e.dir * (e.type === "skeleton" ? 46 : 58) : 0,
    vy: 0,
    alive: true,
    t: Math.random() * 4,
    throwCd: 1.2 + Math.random(),
    hurt: 0,
  }));

  return {
    cols,
    rows: ROWS,
    width: cols * TILE,
    height: ROWS * TILE,
    map,
    blocks,
    pickups,
    enemies,
    start: { x: 2.4 * TILE, y: 13 * TILE },
    flag: { x: 96 * TILE + 10, y: 5 * TILE, h: 8 * TILE },
    gate: { x: 101 * TILE, y: 8 * TILE },
  };
}

export function tileAt(level: { rows: number; cols: number; map: string[][] }, x: number, y: number) {
  if (y < 0 || y >= level.rows || x < 0 || x >= level.cols) return "#";
  return level.map[y][x];
}

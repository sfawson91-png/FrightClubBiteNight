export type SpriteRole = "player" | "enemy" | "pickup";

export type GridSize = 16 | 24 | 32 | 48 | 64 | 96 | 128;

export interface AnimTag {
  name: string;
  from: number;
  to: number;
  fps: number;
  loop: boolean;
}

export interface SpriteLayer {
  id: string;
  name: string;
  visible: boolean;
  /** One flat index buffer per frame. Length = gridWidth * gridHeight. Index 0 is transparent. */
  frames: Uint8Array[];
}

export interface SpriteAsset {
  id: string;
  name: string;
  role: SpriteRole;
  gridWidth: number;
  gridHeight: number;
  /** Locked 32-color palette. Index 0 is transparent; indices 1..31 are hex colors. */
  palette: string[];
  layers: SpriteLayer[];
  tags: AnimTag[];
}

export interface SpritePack {
  version: 1;
  assets: SpriteAsset[];
}

export interface SerializedLayer {
  id: string;
  name: string;
  visible: boolean;
  frames: number[][];
}

export interface SerializedAsset {
  id: string;
  name: string;
  role: SpriteRole;
  gridWidth: number;
  gridHeight: number;
  palette: string[];
  layers: SerializedLayer[];
  tags: AnimTag[];
}

export interface SerializedPack {
  version: 1;
  assets: SerializedAsset[];
}

export const GRID_SIZES: GridSize[] = [16, 24, 32, 48, 64, 96, 128];
export const STORAGE_KEY = "fright-club-sprite-pack-v3";
export const PALETTE_SIZE = 32;
export const MAX_PALETTE_INDEX = 31;

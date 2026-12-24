export type CharacterId = "vampire" | "werewolf" | "swampthing";

export interface CharacterDef {
  id: CharacterId;
  spriteId: string;
  name: string;
  attackName: string;
  attackBlurb: string;
  button: string;
  attackTag: string;
  attackTime: number;
  cooldown: number;
  melee: boolean;
  ranged: boolean;
  reach: number;
  hitH: number;
  lunge: number;
  accent: string;
}

export const CHARACTER_ORDER: CharacterId[] = ["vampire", "werewolf", "swampthing"];

export const CHARACTERS: Record<CharacterId, CharacterDef> = {
  vampire: {
    id: "vampire",
    spriteId: "vampire",
    name: "Vampire",
    attackName: "Crimson Bite",
    attackBlurb: "Close-range crimson fang slash",
    button: "BITE",
    attackTag: "bite",
    attackTime: 0.34,
    cooldown: 0.38,
    melee: true,
    ranged: false,
    reach: 72,
    hitH: 64,
    lunge: 210,
    accent: "#e4334c",
  },
  werewolf: {
    id: "werewolf",
    spriteId: "werewolf",
    name: "Werewolf",
    attackName: "Claw Swipe",
    attackBlurb: "Fast wide-reach triple claw swipe",
    button: "SWIPE",
    attackTag: "attack",
    attackTime: 0.3,
    cooldown: 0.3,
    melee: true,
    ranged: false,
    reach: 92,
    hitH: 70,
    lunge: 140,
    accent: "#e0a24a",
  },
  swampthing: {
    id: "swampthing",
    spriteId: "swamp-thing",
    name: "Swamp Thing",
    attackName: "Water Spit",
    attackBlurb: "Ranged pressurized water-jet projectile",
    button: "SPIT",
    attackTag: "attack",
    attackTime: 0.34,
    cooldown: 0.35,
    melee: false,
    ranged: true,
    reach: 0,
    hitH: 0,
    lunge: 40,
    accent: "#4ad4ff",
  },
};

export function isCharacterId(value: string | null | undefined): value is CharacterId {
  return value === "vampire" || value === "werewolf" || value === "swampthing";
}

export function characterById(id: string | null | undefined): CharacterDef {
  return isCharacterId(id) ? CHARACTERS[id] : CHARACTERS.vampire;
}

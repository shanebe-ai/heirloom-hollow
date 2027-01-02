// Types for shared/rules.js, so the TypeScript client gets the same rules the tests check.

export interface Tile {
  tilled: boolean;
  crop?: string;
  age?: number;
  watered?: boolean;
  dead?: boolean;
  fert?: boolean;
}

export interface Save {
  version: 1;
  day: number;
  season: 0 | 1 | 2 | 3;
  year: number;
  minutes: number;
  coins: number;
  energy: number;
  can: number;
  inventory: Record<string, number>;
  shipping: Record<string, number>;
  tiles: Record<string, Tile>;
  player: { x: number; y: number; scene: 'farm' | 'house' | 'town' | 'ranch' };
  bigCan?: boolean;
  rod?: boolean;
  meals?: { stamp: string; had: string[] };
  hearts?: Record<string, number>;
  talked?: Record<string, number>;
  gifted?: Record<string, number>;
  scenesSeen?: string[];
  steady?: string;
  steadyDeclined?: Record<string, number>;
  engaged?: string;
  weddingDay?: number;
  weddingPending?: boolean;
  spouse?: string;
  marriedDay?: number;
  babyPending?: boolean;
  child?: { name: string; born: number; cuddled: number };
  sound?: boolean;
  weather?: string;
  buildings?: Record<string, boolean>;
  animals?: Animal[];
  festivalsDone?: string[];
  chatMemory?: Record<string, { from: string; text: string }[]>;
  guide?: { seen: boolean; off: boolean; done: string[] };
  profile?: { name: string; gender: 'girl' | 'boy'; look?: string; accessory?: string };
}

export interface Animal { id: string; kind: 'hen' | 'cow'; name: string; happy: number; age: number; fed: number; petted: number }

export interface CropDef {
  name: string;
  plural: string;
  seed: string;
  seedCost: number;
  days: number;
  sell: number;
  regrow: number;
  seasons: number[];
  color?: string;
  flower?: boolean;
}

export interface ItemDef {
  name: string;
  plural: string;
  sell?: number;
  buy?: number;
  crop?: string;
  food?: string;
  gift?: boolean;
}

export declare const SEASONS: string[];
export declare const DAYS_PER_SEASON: number;
export declare const DAY_START: number;
export declare const DAY_END: number;
export declare const MAX_ENERGY: number;
export declare const TIRED_BELOW: number;
export declare const CAN_CAPACITY: number;
export declare const START_COINS: number;
export declare const PASS_OUT_CAP: number;
export declare const ENERGY_COSTS: Record<'hoe' | 'water' | 'plant' | 'harvest', number>;
export declare const GUIDE_STEP_IDS: string[];
export declare const FARMER_LOOKS: { key: string; name: string; gender: 'girl' | 'boy' }[];
export declare const FLOWER_STALL: { item: string; price: number }[];
export declare function nameIsKind(name: string): boolean;
export declare function nameFold(name: string): string;
export declare function nameIsTaken(name: string): boolean;
export declare const CROPS: Record<string, CropDef>;
export declare const ITEMS: Record<string, ItemDef>;

export declare function newSave(): Save;
export declare function cropStage(tile: Tile | undefined): number;
export declare function isRipe(tile: Tile | undefined): boolean;
export declare function plantSeed(save: Save, key: string, item: string): { ok: boolean; msg: string };
export declare function harvestTile(save: Save, key: string): string | null;
export declare function passOutPenalty(coins: number): number;
export declare const WEATHERS: string[];
export declare function rollWeather(save: Save): string;
export declare const ANIMALS: Record<string, { young: string; grows: number; gives: string; home: string; room: number; price: number; name: string }>;
export declare const FARM_BUILDINGS: Record<string, { name: string; price: number; about: string }>;
export declare function animalsOvernight(save: Save, seasonChanged?: boolean): string[];
export declare function buyAnimal(save: Save, kind: string, name?: string): { ok: boolean; msg: string };
export declare function buyBuilding(save: Save, id: string): { ok: boolean; msg: string };
export declare function feedAnimal(save: Save, id: string): { ok: boolean; msg: string };
export declare function petAnimal(save: Save, id: string): { ok: boolean; msg: string };
export declare function advanceNight(save: Save): { lines: string[]; payout: number; seasonChanged: boolean };

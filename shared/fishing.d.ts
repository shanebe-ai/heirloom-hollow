// Types for shared/fishing.js.
import type { Save } from './rules.js';

export interface FishDef {
  name: string;
  plural: string;
  sell: number;
  seasons: number[];
  spots: ('pond' | 'river' | 'dock')[];
  weight: number;
  prefersRain?: boolean;
}

export declare const FISH_ENERGY: number;
export declare const FISH: Record<string, FishDef>;
export declare const FISH_KEYS: string[];
export declare function isFish(item: string): boolean;
export declare function rollCatch(save: Save, spot?: 'pond' | 'river' | 'dock', rand?: () => number): string;
export declare function finishCast(save: Save, spot: 'pond' | 'river' | 'dock', landed: boolean, rand?: () => number): { ok: boolean; caught?: string | null; msg: string };

// Types for shared/festival.js.
import type { Save } from './rules.js';
export declare const FESTIVAL: { season: number; day: number; from: number; to: number; dance: number };
export declare const FLOWER_POINTS: Record<string, number>;
export declare const RIVALS: { who: string; name: string; score: number }[];
export declare function isFestivalDay(save: Save): boolean;
export declare function festivalOn(save: Save): boolean;
export declare function scoreBouquet(items: string[]): number;
export declare function enterContest(save: Save, items: string[]): { ok: boolean; msg: string; score?: number; place?: number; prize?: number };
export declare function askToDance(save: Save, who: string): { ok: boolean; msg: string; yes?: boolean };

// Types for shared/festival.js.
import type { Save } from './rules.js';

export interface FestivalInfo {
  season: number;
  day: number;
  name: string;
  about: string;
  colours: number[];
}

export declare const FESTIVAL: { season: number; day: number; from: number; to: number; dance: number };
export declare const FESTIVALS: FestivalInfo[];
export declare const FLOWER_POINTS: Record<string, number>;
export declare const RIVALS: { who: string; name: string; score: number }[];
export declare const REGATTA_RIVALS: { who: string; name: string; score: number }[];
export declare const HARVEST_RIVALS: { who: string; name: string; score: number }[];
export declare function festivalFor(season: number): FestivalInfo;
export declare function isFestivalDay(save: Save): boolean;
export declare function festivalOn(save: Save): boolean;
export declare function isContestDone(save: Save): boolean;
export declare function isDanceDone(save: Save): boolean;
export declare function scoreBouquet(items: string[]): number;
export declare function scoreHarvestBasket(items: string[]): number;
export declare function enterContest(save: Save, items: string[]): { ok: boolean; msg: string; score?: number; place?: number; prize?: number };
export declare function enterRegatta(save: Save, fishKey: string): { ok: boolean; msg: string; score?: number; place?: number; prize?: number };
export declare function enterHarvestFair(save: Save, items: string[]): { ok: boolean; msg: string; score?: number; place?: number; prize?: number };
export declare function enterLanternFeast(save: Save, item: string): { ok: boolean; msg: string; boost?: number };
export declare function askToDance(save: Save, who: string): { ok: boolean; msg: string; yes?: boolean };

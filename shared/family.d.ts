// Types for shared/family.js.
import type { Save } from './rules.js';
import type { SceneLine } from './scenes.js';

export declare const MARRY_HEARTS: number;
export declare const ENGAGEMENT_DAYS: number;
export declare const BABY_AFTER_DAYS: number;
export declare const RING_PRICE: number;
export declare const VOWS: Record<string, string>;
export declare function weddingScript(who: string): SceneLine[];
export declare function canPropose(save: Save, who: string): { ok: boolean; msg: string };
export declare function propose(save: Save, who: string): { ok: boolean; msg: string };
export declare function completeWedding(save: Save): { ok: boolean; spouse?: string; msg: string };
export declare function welcomeBaby(save: Save, rawName: string): { ok: boolean; msg: string };
export declare function cuddleChild(save: Save): { ok: boolean; msg: string };
export declare function spouseMorningHelp(save: Save, spouseName: string): string[];

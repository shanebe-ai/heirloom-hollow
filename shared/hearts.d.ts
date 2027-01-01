// Types for shared/hearts.js and shared/scenes.js.
import type { Save } from './rules.js';
export type Taste = 'loved' | 'liked' | 'neutral' | 'disliked';
export declare const LOVE_INTERESTS: string[];
export declare const POINTS_PER_HEART: number;
export declare const STEADY_HEARTS: number;
export declare const TASTES: Record<string, { loved: string[]; liked: string[]; disliked: string[]; birthday: [number, number] }>;
export declare function dayIndex(save: Save): number;
export declare function heartsOf(save: Save, who: string): number;
export declare function tasteOf(who: string, item: string): Taste;
export declare function isBirthday(save: Save, who: string): boolean;
export declare function birthdayText(who: string): string;
export declare function seasonBirthdays(season: number, day: number): { today: string[]; nextDay: number | null; next: string[] };
export declare function talkedTo(save: Save, who: string): number;
export declare function canGift(save: Save, who: string): boolean;
export declare function giveGift(save: Save, who: string, item: string): { ok: boolean; msg?: string; taste?: Taste; birthday?: boolean; points?: number; gained?: number; hearts?: number };
export declare function driftHearts(save: Save): void;
export declare function heartWords(save: Save, who: string): string;

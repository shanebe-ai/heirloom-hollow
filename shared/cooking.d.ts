// Types for shared/cooking.js.
import type { Save } from './rules.js';

export interface RecipeDef {
  name: string;
  plural: string;
  ingredients: Record<string, number>;
  energy: number;
  sell: number;
}

export declare const RECIPES: Record<string, RecipeDef>;
export declare const RECIPE_KEYS: string[];
export declare function canCook(save: Save, id: string): boolean;
export declare function cookRecipe(save: Save, id: string): { ok: boolean; msg: string };

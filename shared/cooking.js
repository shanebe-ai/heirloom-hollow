// Home cooking (Milestone 5): unlocked once Fennick adds a kitchen to the farmhouse.
// Pure data and pure functions, shared by the game and tests.

import { FISH_KEYS } from './fishing.js';

/** Recipes the farmhouse stove can make. `'any_fish'` matches whichever fish the farmer holds (cheapest first). */
export const RECIPES = {
  turnip_soup: { name: 'Turnip soup', plural: 'bowls of turnip soup', ingredients: { turnip: 1, milk: 1 }, energy: 45, sell: 220 },
  berry_jam: { name: 'Berry jam', plural: 'jars of berry jam', ingredients: { strawberry: 1, blueberry: 1 }, energy: 50, sell: 130 },
  omelette: { name: 'Farm omelette', plural: 'farm omelettes', ingredients: { egg: 1, tomato: 1 }, energy: 55, sell: 165 },
  pumpkin_pie: { name: 'Pumpkin pie', plural: 'pumpkin pies', ingredients: { pumpkin: 1, egg: 1, milk: 1 }, energy: 90, sell: 620 },
  corn_chowder: { name: 'Corn chowder', plural: 'bowls of corn chowder', ingredients: { corn: 1, potato: 1, milk: 1 }, energy: 75, sell: 400 },
  roasted_yam: { name: 'Honey yam', plural: 'honey yams', ingredients: { yam: 1, honey: 1 }, energy: 60, sell: 240 },
  winter_stew: { name: 'Winter stew', plural: 'bowls of winter stew', ingredients: { kale: 1, radish: 1, snowpea: 1 }, energy: 70, sell: 290 },
  grilled_fish: { name: 'Pan-fried fish', plural: 'plates of pan-fried fish', ingredients: { any_fish: 1 }, energy: 40, sell: 110 },
  fish_pie: { name: 'River fish pie', plural: 'river fish pies', ingredients: { any_fish: 1, potato: 1, egg: 1 }, energy: 80, sell: 340 },
  cranberry_tart: { name: 'Cranberry tart', plural: 'cranberry tarts', ingredients: { cranberry: 1, egg: 1, honey: 1 }, energy: 65, sell: 220 },
};

export const RECIPE_KEYS = Object.keys(RECIPES);

/** Cheapest fish currently in the bag, for `'any_fish'` recipes. */
function pickFish(inv) {
  for (const k of FISH_KEYS) if ((inv[k] ?? 0) > 0) return k;
  return null;
}

/** True when the farmer has every ingredient for a recipe. */
export function canCook(save, id) {
  const r = RECIPES[id];
  if (!r || !save.buildings?.house2) return false;
  for (const [item, need] of Object.entries(r.ingredients)) {
    if (item === 'any_fish') {
      const totalFish = FISH_KEYS.reduce((n, k) => n + (save.inventory[k] ?? 0), 0);
      if (totalFish < need) return false;
    } else if ((save.inventory[item] ?? 0) < need) {
      return false;
    }
  }
  return true;
}

/** Cook one dish on the farmhouse stove. Consumes ingredients and puts the dish in the bag. */
export function cookRecipe(save, id) {
  const r = RECIPES[id];
  if (!r) return { ok: false, msg: 'No recipe for that.' };
  if (!save.buildings?.house2) return { ok: false, msg: 'You need a kitchen first. Ask Fennick at the smithy to extend the farmhouse.' };
  if (!canCook(save, id)) return { ok: false, msg: 'You are missing an ingredient for that.' };
  for (const [item, need] of Object.entries(r.ingredients)) {
    if (item === 'any_fish') {
      for (let i = 0; i < need; i++) {
        const fish = pickFish(save.inventory);
        save.inventory[fish] -= 1;
        if (!save.inventory[fish]) delete save.inventory[fish];
      }
    } else {
      save.inventory[item] -= need;
      if (!save.inventory[item]) delete save.inventory[item];
    }
  }
  save.inventory[id] = (save.inventory[id] ?? 0) + 1;
  return { ok: true, msg: `Cooked ${r.name.toLowerCase()}. Smells wonderful.` };
}

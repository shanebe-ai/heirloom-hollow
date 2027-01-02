// Seasonal festivals (Milestones 4 & 5): one on Day 14 of every season, 10am to 4pm
// in Hollow Square. Shops shut, everyone gathers round the fountain, each season has
// its own event judged by code, and there is a dance at 3pm.

import { heartsOf, LOVE_INTERESTS, TASTES } from './hearts.js';
import { ITEMS } from './rules.js';
import { FISH } from './fishing.js';
import { RECIPES } from './cooking.js';

export const FESTIVAL = { season: 0, day: 14, from: 10 * 60, to: 16 * 60, dance: 15 * 60 };

/** The four seasonal festivals, one on Day 14 of every season. */
export const FESTIVALS = [
  {
    season: 0, day: 14, name: 'The Flower Festival',
    about: 'Enter three flowers from your bag. Rarer flowers and more kinds score higher. The Mayor judges at once, being impatient.',
    colours: [0xf26b9d, 0xffd166, 0x7fc35a, 0x5b7fc4, 0xf08a2c],
  },
  {
    season: 1, day: 14, name: 'The River Regatta',
    about: 'Enter your finest fish from the river, dock or pond. Captain Gull weighs every catch beside the fountain.',
    colours: [0x4fa8d0, 0xffd166, 0x6ec3e6, 0xfff6e6, 0xf26b5b],
  },
  {
    season: 2, day: 14, name: 'The Harvest Fair',
    about: 'Enter a basket of three farm goods or cooked dishes. Higher value and variety impress the judges.',
    colours: [0xf08a2c, 0xd9822b, 0xffd166, 0xc0304a, 0x7a4fa0],
  },
  {
    season: 3, day: 14, name: 'Lantern Eve',
    about: 'Share a warm dish or food at the village feast under the lanterns. Home cooking warms every heart in the valley.',
    colours: [0xffd166, 0xfff6e6, 0x9fd8f0, 0xe8e8ff, 0xf0a03c],
  },
];

/** How rare each flower is, for the Spring judging. */
export const FLOWER_POINTS = { daisy: 1, tulip: 2, sunflower: 3, winterrose: 5 };
/** The other entries in Spring: the Mayor has seen them all before. */
export const RIVALS = [
  { who: 'rosie', name: 'Rosie', score: 9 },
  { who: 'marigold', name: 'Marigold', score: 8 },
  { who: 'clementine', name: 'Clementine', score: 6 },
];
export const REGATTA_RIVALS = [
  { who: 'gull', name: 'Captain Gull', score: 90 },
  { who: 'theo', name: 'Theo', score: 60 },
  { who: 'jed', name: 'Jed', score: 30 },
];
export const HARVEST_RIVALS = [
  { who: 'june', name: 'June', score: 420 },
  { who: 'benji', name: 'Benji', score: 260 },
  { who: 'tibbs', name: 'Mrs. Tibbs', score: 150 },
];

export const PRIZES = [500, 200, 100];
export const HARVEST_PRIZES = [600, 250, 120];
export const DANCE_HEARTS = 4;
export const DANCE_POINTS = 50;

export function festivalFor(season) {
  return FESTIVALS[season] ?? FESTIVALS[0];
}

export function isFestivalDay(save) {
  return save.day === FESTIVAL.day && save.season >= 0 && save.season < FESTIVALS.length;
}

export function festivalOn(save) {
  return isFestivalDay(save) && save.minutes >= FESTIVAL.from && save.minutes < FESTIVAL.to;
}

function contestKey(save) {
  return save.season === 0 ? `${save.year}-contest` : `${save.year}-${save.season}-contest`;
}

function danceKey(save) {
  return save.season === 0 ? `${save.year}-dance` : `${save.year}-${save.season}-dance`;
}

export function isContestDone(save) {
  const done = save.festivalsDone ?? [];
  return done.includes(contestKey(save)) || (save.season === 0 && done.includes(`${save.year}-0-contest`));
}

export function isDanceDone(save) {
  const done = save.festivalsDone ?? [];
  return done.includes(danceKey(save)) || (save.season === 0 && done.includes(`${save.year}-0-dance`));
}

/** A bouquet of three: rarity, plus two for each different kind. */
export function scoreBouquet(items) {
  if (items.length !== 3 || items.some((i) => !(i in FLOWER_POINTS))) return 0;
  return items.reduce((n, i) => n + FLOWER_POINTS[i], 0) + 2 * new Set(items).size;
}

/** Spring 14: Enter the flower contest once a year. Takes the flowers, places the bouquet, pays the prize. */
export function enterContest(save, items) {
  if (!festivalOn(save) || save.season !== 0) return { ok: false, msg: 'The flower contest is on Spring 14, 10am to 4pm, in the square.' };
  save.festivalsDone ??= [];
  if (isContestDone(save)) return { ok: false, msg: 'You have entered already this year. The Mayor has your bouquet pinned to his lapel.' };
  const need = {};
  for (const i of items) need[i] = (need[i] ?? 0) + 1;
  if (items.length !== 3 || Object.entries(need).some(([i, n]) => !(i in FLOWER_POINTS) || (save.inventory[i] ?? 0) < n)) {
    return { ok: false, msg: 'A bouquet is three flowers from your bag: daisies, pink tulips, sunflowers or winter roses.' };
  }
  for (const [i, n] of Object.entries(need)) {
    save.inventory[i] -= n;
    if (!save.inventory[i]) delete save.inventory[i];
  }
  save.festivalsDone.push(contestKey(save));
  const score = scoreBouquet(items);
  const place = RIVALS.filter((r) => r.score >= score).length; // ties go to the regulars, as they always have
  const prize = PRIZES[place] ?? 0;
  save.coins += prize;
  if (place === 0) save.inventory.blue_ribbon = (save.inventory.blue_ribbon ?? 0) + 1;
  const words = ['first', 'second', 'third'][place];
  const msg = words
    ? `The Mayor clears his throat. "In ${words} place... er... ${save.profile?.name || 'the new farmer'}!" ${prize} coins${place === 0 ? ' and a blue ribbon' : ''}. Your bouquet scored ${score}.`
    : `Your bouquet scored ${score}. Rosie wins again, blushing. Next year.`;
  return { ok: true, score, place, prize, msg };
}

/** Summer 14: River Regatta fishing contest. Enter one fish from the bag. */
export function enterRegatta(save, fishKey) {
  if (!festivalOn(save) || save.season !== 1) return { ok: false, msg: 'The River Regatta is on Summer 14, 10am to 4pm, in the square.' };
  save.festivalsDone ??= [];
  if (isContestDone(save)) return { ok: false, msg: 'You have already weighed your catch at this year\'s Regatta.' };
  if (!(fishKey in FISH) || (save.inventory[fishKey] ?? 0) <= 0) {
    return { ok: false, msg: 'Pick a fish from your bag to enter the Regatta.' };
  }
  save.inventory[fishKey] -= 1;
  if (!save.inventory[fishKey]) delete save.inventory[fishKey];
  save.festivalsDone.push(contestKey(save));
  const score = FISH[fishKey].sell;
  const place = REGATTA_RIVALS.filter((r) => r.score >= score).length;
  const prize = PRIZES[place] ?? 0;
  save.coins += prize;
  if (place === 0) save.inventory.gold_lure = (save.inventory.gold_lure ?? 0) + 1;
  const words = ['first', 'second', 'third'][place];
  const msg = words
    ? `Captain Gull holds up your ${FISH[fishKey].name.toLowerCase()}! "${words[0].toUpperCase() + words.slice(1)} place!" ${prize} coins${place === 0 ? ' and a golden lure' : ''}.`
    : `Captain Gull nods kindly at your ${FISH[fishKey].name.toLowerCase()}, then pulls out an enormous pike of his own. Next summer!`;
  return { ok: true, score, place, prize, msg };
}

/** Autumn 14: Harvest Fair basket of three sellable farm goods or cooked dishes. */
export function scoreHarvestBasket(items) {
  if (items.length !== 3 || items.some((i) => !(ITEMS[i]?.sell > 0))) return 0;
  const base = items.reduce((n, i) => n + ITEMS[i].sell, 0);
  return base + 40 * new Set(items).size;
}

export function enterHarvestFair(save, items) {
  if (!festivalOn(save) || save.season !== 2) return { ok: false, msg: 'The Harvest Fair is on Autumn 14, 10am to 4pm, in the square.' };
  save.festivalsDone ??= [];
  if (isContestDone(save)) return { ok: false, msg: 'Your harvest basket is already on display by the fountain.' };
  const need = {};
  for (const i of items) need[i] = (need[i] ?? 0) + 1;
  if (items.length !== 3 || Object.entries(need).some(([i, n]) => !(ITEMS[i]?.sell > 0) || (save.inventory[i] ?? 0) < n)) {
    return { ok: false, msg: 'Pick three crops, eggs, milk, fish or cooked dishes from your bag.' };
  }
  for (const [i, n] of Object.entries(need)) {
    save.inventory[i] -= n;
    if (!save.inventory[i]) delete save.inventory[i];
  }
  save.festivalsDone.push(contestKey(save));
  const score = scoreHarvestBasket(items);
  const place = HARVEST_RIVALS.filter((r) => r.score >= score).length;
  const prize = HARVEST_PRIZES[place] ?? 0;
  save.coins += prize;
  if (place === 0) save.inventory.harvest_ribbon = (save.inventory.harvest_ribbon ?? 0) + 1;
  const words = ['first', 'second', 'third'][place];
  const msg = words
    ? `The judges beam over your harvest basket! ${words[0].toUpperCase() + words.slice(1)} place: ${prize} coins${place === 0 ? ' and a harvest ribbon' : ''}. Score: ${score}.`
    : `Your basket scored ${score}. June's prize pumpkins took the day, though everyone praised your produce.`;
  return { ok: true, score, place, prize, msg };
}

/** Winter 14: Lantern Eve community feast. Sharing a dish warms every villager's heart. */
export function enterLanternFeast(save, item) {
  if (!festivalOn(save) || save.season !== 3) return { ok: false, msg: 'Lantern Eve is on Winter 14, 10am to 4pm, in the square.' };
  save.festivalsDone ??= [];
  if (isContestDone(save)) return { ok: false, msg: 'Your dish is already warming the Lantern Eve feast table.' };
  if (!ITEMS[item]?.food || (save.inventory[item] ?? 0) <= 0) {
    return { ok: false, msg: 'Bring a cooked dish or food from your bag to share at the feast.' };
  }
  save.inventory[item] -= 1;
  if (!save.inventory[item]) delete save.inventory[item];
  save.festivalsDone.push(contestKey(save));
  const homeCooked = item in RECIPES;
  const boost = homeCooked ? 60 : 30;
  save.hearts ??= {};
  for (const who of Object.keys(TASTES)) {
    save.hearts[who] = Math.min(1000, (save.hearts[who] ?? 0) + boost);
  }
  save.inventory.lantern_charm = (save.inventory.lantern_charm ?? 0) + 1;
  const msg = homeCooked
    ? `Everyone gathers round your homemade ${ITEMS[item].name.toLowerCase()}. Every heart in the valley warms, and the Mayor hands you a lantern keepsake.`
    : `You set ${ITEMS[item].name.toLowerCase()} on the feast table under the lanterns. Everyone smiles, and you receive a lantern keepsake.`;
  return { ok: true, boost, msg };
}

/** Ask someone to dance: yes by hearts, steady or marriage, once per festival. */
export function askToDance(save, who) {
  if (!isFestivalDay(save) || save.minutes < FESTIVAL.dance || save.minutes >= FESTIVAL.to) return { ok: false, msg: 'The dance is at 3pm on festival day.' };
  if (!LOVE_INTERESTS.includes(who)) return { ok: false, msg: 'That is not who you are hoping to dance with.' };
  save.festivalsDone ??= [];
  if (isDanceDone(save)) return { ok: false, msg: 'You have had your dance at this festival.' };
  if (heartsOf(save, who) < DANCE_HEARTS && save.steady !== who && save.spouse !== who) {
    return { ok: true, yes: false, msg: 'They smile, but shake their head. Maybe next festival, once you know each other better.' };
  }
  save.festivalsDone.push(danceKey(save));
  save.hearts ??= {};
  save.hearts[who] = Math.min(1000, (save.hearts[who] ?? 0) + DANCE_POINTS);
  return { ok: true, yes: true, msg: 'They take your hand. The fiddle starts up, and the whole square turns.' };
}

// The Flower Festival, Spring 14 (Milestone 4). Everyone gathers in Hollow
// Square from 10am to 4pm, the shops shut, there is a flower contest judged
// by code, and a dance at 3pm. The AI only talks; the results are code.

import { heartsOf, LOVE_INTERESTS } from './hearts.js';

export const FESTIVAL = { season: 0, day: 14, from: 10 * 60, to: 16 * 60, dance: 15 * 60 };
/** How rare each flower is, for the judging. */
export const FLOWER_POINTS = { daisy: 1, tulip: 2, sunflower: 3, winterrose: 5 };
/** The other entries, every year: the Mayor has seen them all before. */
export const RIVALS = [
  { who: 'rosie', name: 'Rosie', score: 9 },
  { who: 'marigold', name: 'Marigold', score: 8 },
  { who: 'clementine', name: 'Clementine', score: 6 },
];
export const PRIZES = [500, 200, 100];
export const DANCE_HEARTS = 4;
export const DANCE_POINTS = 50;

export function isFestivalDay(save) {
  return save.season === FESTIVAL.season && save.day === FESTIVAL.day;
}

export function festivalOn(save) {
  return isFestivalDay(save) && save.minutes >= FESTIVAL.from && save.minutes < FESTIVAL.to;
}

/** A bouquet of three: rarity, plus two for each different kind. */
export function scoreBouquet(items) {
  if (items.length !== 3 || items.some((i) => !(i in FLOWER_POINTS))) return 0;
  return items.reduce((n, i) => n + FLOWER_POINTS[i], 0) + 2 * new Set(items).size;
}

/** Enter the contest once a festival. Takes the flowers, places the bouquet, pays the prize. */
export function enterContest(save, items) {
  if (!festivalOn(save)) return { ok: false, msg: 'The contest is on Spring 14, 10am to 4pm, in the square.' };
  save.festivalsDone ??= [];
  const key = `${save.year}-contest`;
  if (save.festivalsDone.includes(key)) return { ok: false, msg: 'You have entered already this year. The Mayor has your bouquet pinned to his lapel.' };
  const need = {};
  for (const i of items) need[i] = (need[i] ?? 0) + 1;
  if (items.length !== 3 || Object.entries(need).some(([i, n]) => !(i in FLOWER_POINTS) || (save.inventory[i] ?? 0) < n)) {
    return { ok: false, msg: 'A bouquet is three flowers from your bag: daisies, pink tulips, sunflowers or winter roses.' };
  }
  for (const [i, n] of Object.entries(need)) {
    save.inventory[i] -= n;
    if (!save.inventory[i]) delete save.inventory[i];
  }
  save.festivalsDone.push(key);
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

/** Ask someone to dance: yes by hearts, once a festival. A yes warms them a little more. */
export function askToDance(save, who) {
  if (!isFestivalDay(save) || save.minutes < FESTIVAL.dance || save.minutes >= FESTIVAL.to) return { ok: false, msg: 'The dance is at 3pm on festival day.' };
  if (!LOVE_INTERESTS.includes(who)) return { ok: false, msg: 'That is not who you are hoping to dance with.' };
  save.festivalsDone ??= [];
  const key = `${save.year}-dance`;
  if (save.festivalsDone.includes(key)) return { ok: false, msg: 'You have had your dance this year.' };
  if (heartsOf(save, who) < DANCE_HEARTS && save.steady !== who) return { ok: true, yes: false, msg: 'They smile, but shake their head. Maybe next year, once you know each other better.' };
  save.festivalsDone.push(key);
  save.hearts ??= {};
  save.hearts[who] = Math.min(1000, (save.hearts[who] ?? 0) + DANCE_POINTS);
  return { ok: true, yes: true, msg: 'They take your hand. The fiddle starts up, and the whole square turns.' };
}

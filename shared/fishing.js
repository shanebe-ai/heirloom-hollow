// Fishing (Milestone 5). Pure data and pure functions shared by the game and tests.
// Code decides what bites, what it sells for, and how much energy a cast takes.

export const FISH_ENERGY = 3;

/** Six valley fish, by season and spot. `seasons` are 0..3; `spots` are 'dock', 'river', 'pond'. */
export const FISH = {
  minnow: { name: 'River minnow', plural: 'river minnows', sell: 35, seasons: [0, 1, 2, 3], spots: ['pond', 'river', 'dock'], weight: 40 },
  perch: { name: 'Golden perch', plural: 'golden perch', sell: 65, seasons: [0, 1, 2], spots: ['pond', 'river', 'dock'], weight: 30 },
  sunfish: { name: 'Summer sunfish', plural: 'summer sunfish', sell: 95, seasons: [1], spots: ['river', 'dock'], weight: 25 },
  trout: { name: 'Speckled trout', plural: 'speckled trout', sell: 110, seasons: [0, 2], spots: ['river', 'dock'], weight: 22, prefersRain: true },
  carp: { name: 'Winter carp', plural: 'winter carp', sell: 135, seasons: [3], spots: ['pond', 'river', 'dock'], weight: 24 },
  pike: { name: 'Hollow pike', plural: 'hollow pike', sell: 180, seasons: [2, 3], spots: ['dock'], weight: 12 },
};

export const FISH_KEYS = Object.keys(FISH);

export function isFish(item) {
  return item in FISH;
}

/** Pick which fish bites right now, weighted by season, spot and weather. */
export function rollCatch(save, spot = 'dock', rand = Math.random) {
  const season = save.season ?? 0;
  const wet = save.weather === 'rain' || save.weather === 'storm';
  const pool = Object.entries(FISH)
    .filter(([, f]) => f.seasons.includes(season) && f.spots.includes(spot))
    .map(([key, f]) => ({ key, w: f.weight * (f.prefersRain && wet ? 1.8 : 1) }));
  if (!pool.length) return 'minnow';
  const total = pool.reduce((n, p) => n + p.w, 0);
  let pick = rand() * total;
  for (const p of pool) {
    pick -= p.w;
    if (pick <= 0) return p.key;
  }
  return pool[pool.length - 1].key;
}

/** Complete a cast: checks rod and energy, spends energy, and adds the fish if landed. */
export function finishCast(save, spot, landed, rand = Math.random) {
  if (!save.rod) return { ok: false, msg: 'You need a fishing rod first. Pip and Poppy sell one at the General Store.' };
  if (save.energy < FISH_ENERGY) return { ok: false, msg: 'Too tired to cast. A meal or a sleep will bring your energy back.' };
  save.energy = Math.max(0, save.energy - FISH_ENERGY);
  if (!landed) return { ok: true, caught: null, msg: 'It slipped the hook. Next cast.' };
  const fish = rollCatch(save, spot, rand);
  save.inventory[fish] = (save.inventory[fish] ?? 0) + 1;
  return { ok: true, caught: fish, msg: `You landed a ${FISH[fish].name.toLowerCase()}!` };
}

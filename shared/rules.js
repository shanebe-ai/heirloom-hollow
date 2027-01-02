// The farming rules, shared by the game and its tests. Pure functions only:
// they take a save object and return what changed, so the same code that runs
// in the browser can be tested here. Game code decides; nothing in here talks.

import { driftHearts } from './hearts.js';
import { FISH } from './fishing.js';
import { RECIPES } from './cooking.js';

export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const DAYS_PER_SEASON = 14;
export const DAY_START = 6 * 60; // 6:00am, in minutes from midnight
export const DAY_END = 26 * 60; // 2:00am the next night, when the farmer passes out
export const MAX_ENERGY = 100;
export const TIRED_BELOW = 15;
export const CAN_CAPACITY = 20;
export const START_COINS = 500;
export const PASS_OUT_CAP = 50;

export const ENERGY_COSTS = { hoe: 2, water: 1, plant: 0, harvest: 0 };

/** The four Spring crops. `days` is watered nights needed to ripen; `regrow` is
 *  nights to ripen again after a harvest (0 means the plant is done). */
export const CROPS = {
  turnip: { name: 'Turnip', plural: 'turnips', seed: 'seed_turnip', seedCost: 20, days: 4, sell: 35, regrow: 0, seasons: [0] },
  strawberry: { name: 'Strawberry', plural: 'strawberries', seed: 'seed_strawberry', seedCost: 40, days: 5, sell: 35, regrow: 2, seasons: [0] },
  potato: { name: 'Potato', plural: 'potatoes', seed: 'seed_potato', seedCost: 30, days: 6, sell: 60, regrow: 0, seasons: [0] },
  tulip: { name: 'Pink tulip', plural: 'pink tulips', seed: 'seed_tulip', seedCost: 25, days: 6, sell: 70, regrow: 0, seasons: [0] },
  // Summer
  tomato: { name: 'Tomato', plural: 'tomatoes', seed: 'seed_tomato', seedCost: 40, days: 5, sell: 45, regrow: 2, seasons: [1], color: '#e8483f' },
  corn: { name: 'Corn', plural: 'corn', seed: 'seed_corn', seedCost: 60, days: 9, sell: 130, regrow: 0, seasons: [1, 2], color: '#ffd166' },
  blueberry: { name: 'Blueberry', plural: 'blueberries', seed: 'seed_blueberry', seedCost: 70, days: 6, sell: 45, regrow: 2, seasons: [1], color: '#4f6fd0' },
  melon: { name: 'Melon', plural: 'melons', seed: 'seed_melon', seedCost: 80, days: 10, sell: 250, regrow: 0, seasons: [1], color: '#7fc35a' },
  // Autumn
  pumpkin: { name: 'Pumpkin', plural: 'pumpkins', seed: 'seed_pumpkin', seedCost: 100, days: 11, sell: 320, regrow: 0, seasons: [2], color: '#f08a2c' },
  eggplant: { name: 'Eggplant', plural: 'eggplants', seed: 'seed_eggplant', seedCost: 20, days: 5, sell: 60, regrow: 0, seasons: [2], color: '#7a4fa0' },
  cranberry: { name: 'Cranberry', plural: 'cranberries', seed: 'seed_cranberry', seedCost: 100, days: 6, sell: 65, regrow: 3, seasons: [2], color: '#c0304a' },
  yam: { name: 'Yam', plural: 'yams', seed: 'seed_yam', seedCost: 60, days: 9, sell: 160, regrow: 0, seasons: [2], color: '#c97a4a' },
  // Winter: hardy things that like the cold
  kale: { name: 'Winter kale', plural: 'winter kale', seed: 'seed_kale', seedCost: 30, days: 6, sell: 80, regrow: 0, seasons: [3], color: '#3f8f5a' },
  snowpea: { name: 'Snow pea', plural: 'snow peas', seed: 'seed_snowpea', seedCost: 50, days: 5, sell: 40, regrow: 2, seasons: [3], color: '#9be07a' },
  radish: { name: 'Frost radish', plural: 'frost radishes', seed: 'seed_radish', seedCost: 40, days: 7, sell: 110, regrow: 0, seasons: [3], color: '#f26b9d' },
  winterrose: { name: 'Winter rose', plural: 'winter roses', seed: 'seed_winterrose', seedCost: 60, days: 8, sell: 180, regrow: 0, seasons: [3], color: '#e8e8ff', flower: true },
};
CROPS.tulip.flower = true;

/** Everything a player can hold: produce (with a sell price) and seeds (with a buy price). */
export const ITEMS = {
  ...Object.fromEntries(Object.entries(CROPS).filter(([k]) => !['turnip', 'strawberry', 'potato', 'tulip'].includes(k)).flatMap(([k, c]) => [
    [k, { name: c.name, plural: c.plural, sell: c.sell }],
    [c.seed, { name: `${c.name} seeds`, plural: `${c.name.toLowerCase()} seeds`, buy: c.seedCost, crop: k }],
  ])),
  turnip: { name: 'Turnip', plural: 'turnips', sell: CROPS.turnip.sell },
  strawberry: { name: 'Strawberry', plural: 'strawberries', sell: CROPS.strawberry.sell },
  potato: { name: 'Potato', plural: 'potatoes', sell: CROPS.potato.sell },
  tulip: { name: 'Pink tulip', plural: 'pink tulips', sell: CROPS.tulip.sell },
  daisy: { name: 'Daisy', plural: 'daisies', sell: 20 },
  sunflower: { name: 'Sunflower', plural: 'sunflowers', sell: 45 },
  seed_turnip: { name: 'Turnip seeds', plural: 'turnip seeds', buy: CROPS.turnip.seedCost, crop: 'turnip' },
  seed_strawberry: { name: 'Strawberry seeds', plural: 'strawberry seeds', buy: CROPS.strawberry.seedCost, crop: 'strawberry' },
  seed_potato: { name: 'Potato seeds', plural: 'potato seeds', buy: CROPS.potato.seedCost, crop: 'potato' },
  seed_tulip: { name: 'Pink tulip seeds', plural: 'pink tulip seeds', buy: CROPS.tulip.seedCost, crop: 'tulip' },
  fertiliser: { name: 'Basic fertiliser', plural: 'basic fertiliser', buy: 20 },
  // Animals and what they give
  hay: { name: 'Hay', plural: 'hay', buy: 20 },
  egg: { name: 'Egg', plural: 'eggs', sell: 70 },
  milk: { name: 'Milk', plural: 'milk', sell: 150 },
  blue_ribbon: { name: 'Blue ribbon', plural: 'blue ribbons', gift: true },
  gold_lure: { name: 'Golden lure', plural: 'golden lures', gift: true },
  harvest_ribbon: { name: 'Harvest ribbon', plural: 'harvest ribbons', gift: true },
  lantern_charm: { name: 'Lantern keepsake', plural: 'lantern keepsakes', gift: true },
  ring: { name: 'Silver band', plural: 'silver bands', buy: 1000, gift: true },
  // Fish from the pond, river and dock
  ...Object.fromEntries(Object.entries(FISH).map(([k, f]) => [k, { name: f.name, plural: f.plural, sell: f.sell }])),
  // Home cooked dishes from the farmhouse kitchen: eat from the bag, ship, or give.
  ...Object.fromEntries(Object.entries(RECIPES).map(([k, r]) => [k, { name: r.name, plural: r.plural, sell: r.sell, food: k }])),
  // Food to carry: eat it from the bag, or give it as a gift.
  pie: { name: 'Slice of pie', plural: 'slices of pie', food: 'pie' },
  bread: { name: 'Loaf of bread', plural: 'loaves of bread', food: 'bread' },
  honey: { name: 'Jar of honey', plural: 'jars of honey', food: 'honey' },
  // Little things from the shops, for giving.
  clay_cup: { name: 'Clay cup', plural: 'clay cups', buy: 60, gift: true },
  ribbon: { name: 'Silk ribbon', plural: 'silk ribbons', buy: 45, gift: true },
  book: { name: 'Storybook', plural: 'storybooks', buy: 50, gift: true },
};

/** A brand new farm: Spring 1 of year 1, 500 coins, 10 turnip seeds, a full can,
 *  and a few tiles Grandma had already tilled in the field (x 11 to 13, y 3 to 4). */
export function newSave() {
  const tiles = {};
  for (const [x, y] of [[11, 3], [12, 3], [13, 3], [11, 4], [12, 4]]) tiles[`${x},${y}`] = { tilled: true };
  return {
    version: 1,
    day: 1,
    season: 0,
    year: 1,
    minutes: DAY_START,
    weather: 'sunny',
    coins: START_COINS,
    energy: MAX_ENERGY,
    can: CAN_CAPACITY,
    inventory: { seed_turnip: 10 },
    shipping: {},
    tiles,
    player: { x: 5, y: 7, scene: 'farm' },
  };
}

/** Which drawn stage a crop is at: 0 to 3 growing, 4 ripe. */
export function cropStage(tile) {
  if (!tile?.crop) return -1;
  const crop = CROPS[tile.crop];
  if (!crop) return -1;
  const age = tile.age ?? 0;
  if (age >= crop.days) return 4;
  return Math.min(3, Math.floor((age / crop.days) * 4));
}

export function isRipe(tile) {
  return cropStage(tile) === 4;
}

/** Plant one seed on a tilled, empty tile. Refuses out-of-season seeds so
 *  crops can neither exploit off-season growth nor silently wither on Day 14. */
export function plantSeed(save, key, item) {
  const tile = save.tiles[key];
  const cropKey = ITEMS[item]?.crop;
  const crop = cropKey && CROPS[cropKey];
  if (!tile?.tilled || tile.crop || tile.dead || !crop) return { ok: false, msg: 'You cannot plant that here.' };
  if (!crop.seasons.includes(save.season)) {
    const when = crop.seasons.map((s) => SEASONS[s]).join(' or ');
    return { ok: false, msg: `${crop.name} will not grow in ${SEASONS[save.season]}. Save the seeds for ${when}.` };
  }
  if ((save.inventory[item] ?? 0) <= 0) return { ok: false, msg: 'Out of those seeds. The General Store in town has more.' };
  save.inventory[item] -= 1;
  if (!save.inventory[item]) delete save.inventory[item];
  tile.crop = cropKey;
  tile.age = 0;
  tile.watered = save.weather === 'rain' || save.weather === 'storm';
  return { ok: true, msg: '' };
}

/** Harvest one tile. Returns the item gained, or null when there is nothing to pick.
 *  Regrowing crops stay planted and drop back so they ripen again in `regrow` nights;
 *  the rest leave plain tilled soil behind. */
export function harvestTile(save, key) {
  const tile = save.tiles[key];
  if (!tile?.crop || tile.dead || !isRipe(tile)) return null;
  const cropKey = tile.crop;
  const crop = CROPS[cropKey];
  save.inventory[cropKey] = (save.inventory[cropKey] ?? 0) + 1;
  const wet = save.weather === 'rain' || save.weather === 'storm';
  if (crop.regrow > 0) {
    tile.age = crop.days - crop.regrow;
    tile.watered = wet;
  } else {
    delete tile.crop;
    delete tile.age;
    tile.watered = false;
  }
  return cropKey;
}

/** A count of days since the farm began. */
function dayIndexOf(save) {
  return (save.year - 1) * 56 + save.season * 14 + save.day;
}

function seeded(n) {
  let x = (n * 2654435761) >>> 0;
  x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0;
  return ((x ^ (x >>> 13)) >>> 0) / 4294967296;
}

export const WEATHERS = ['sunny', 'cloudy', 'rain', 'storm', 'snow'];

/** The day's weather, decided by the date so it is the same on every phone. Hazel's first
 *  week and every seasonal festival day are fair (gentle snow on Lantern Eve). */
export function rollWeather(save) {
  const idx = dayIndexOf(save);
  if (save.year === 1 && save.season === 0 && save.day <= 7) return 'sunny';
  if (save.day === 14) return save.season === 3 ? 'snow' : 'sunny';
  const r = seeded(idx);
  if (save.season === 3) return r < 0.35 ? 'snow' : r < 0.6 ? 'cloudy' : 'sunny';
  if (save.season === 1) return r < 0.08 ? 'storm' : r < 0.2 ? 'rain' : r < 0.35 ? 'cloudy' : 'sunny';
  return r < 0.22 ? 'rain' : r < 0.42 ? 'cloudy' : 'sunny';
}

/** Animals: chicks and calves, hens and cows. */
export const ANIMALS = {
  hen: { young: 'chick', grows: 3, gives: 'egg', home: 'coop', room: 4, price: 300, name: 'Chick' },
  cow: { young: 'calf', grows: 5, gives: 'milk', home: 'barn', room: 2, price: 1500, name: 'Calf' },
};
export const FARM_BUILDINGS = {
  coop: { name: 'Coop', price: 2000, about: 'Houses up to four hens. Fennick builds it beside the field.' },
  barn: { name: 'Barn', price: 6000, about: 'Houses two cows. Fennick builds it by the pond.' },
  scarecrow: { name: 'Scarecrow', price: 500, about: 'Keeps storms and crows off the field.' },
  house2: { name: 'Farmhouse extension', price: 5000, about: 'Adds a kitchen for cooking and a nursery for a family.' },
};

/** Overnight for animals: age, happiness, and an egg or milk from the happy ones. */
export function animalsOvernight(save, seasonChanged = false) {
  const lines = [];
  const today = dayIndexOf(save) - 1; // the day that just ended
  const endedSeason = seasonChanged ? (save.season + SEASONS.length - 1) % SEASONS.length : save.season;
  for (const a of save.animals ?? []) {
    const def = ANIMALS[a.kind];
    if (!def) continue;
    // In summer they graze for themselves, including on Summer 14 as autumn arrives.
    const fed = a.fed === today || endedSeason === 1;
    const petted = a.petted === today;
    a.happy = Math.max(0, Math.min(100, (a.happy ?? 50) + (fed ? 5 : -15) + (petted ? 6 : -2)));
    a.age = (a.age ?? 0) + 1;
    if (a.age === def.grows) lines.push(`${a.name} has grown into a ${a.kind}.`);
    if (a.age > def.grows && fed && a.happy >= 30) {
      save.inventory[def.gives] = (save.inventory[def.gives] ?? 0) + 1;
      lines.push(`${a.name} gave you ${def.gives === 'egg' ? 'an egg' : 'some milk'}.`);
    } else if (!fed && a.age > def.grows) {
      lines.push(`${a.name} went hungry yesterday and gave nothing. Hay from June's ranch, in the bag, feeds them.`);
    }
  }
  return lines;
}

/** Buy a young animal at the ranch: needs a home with room. */
export function buyAnimal(save, kind, name) {
  const def = ANIMALS[kind];
  if (!def) return { ok: false, msg: 'June does not sell those.' };
  if (!save.buildings?.[def.home]) return { ok: false, msg: `You need a ${def.home} first. Fennick at the smithy builds them.` };
  const have = (save.animals ?? []).filter((a) => a.kind === kind).length;
  if (have >= def.room) return { ok: false, msg: `Your ${def.home} is full.` };
  if (save.coins < def.price) return { ok: false, msg: `That is ${def.price} coins. You have ${save.coins}.` };
  const clean = String(name ?? '').replace(/[^\p{L}\p{N} ']/gu, '').trim().slice(0, 12) || `${def.name} ${have + 1}`;
  save.coins -= def.price;
  save.animals ??= [];
  save.animals.push({ id: `${kind}${Date.now() % 100000}${have}`, kind, name: clean, happy: 60, age: 0, fed: -1, petted: -1 });
  return { ok: true, msg: `${clean} the ${def.young} is yours. They will be waiting at your ${def.home}.` };
}

/** Fennick builds on the farm. */
export function buyBuilding(save, id) {
  const b = FARM_BUILDINGS[id];
  if (!b) return { ok: false, msg: 'Fennick does not build that.' };
  if (save.buildings?.[id]) return { ok: false, msg: `You already have a ${b.name.toLowerCase()}.` };
  if (save.coins < b.price) return { ok: false, msg: `That is ${b.price} coins. You have ${save.coins}.` };
  save.coins -= b.price;
  save.buildings = { ...(save.buildings ?? {}), [id]: true };
  if (id === 'house2') {
    return { ok: true, msg: 'Fennick extends the farmhouse with a kitchen and nursery. Walk inside to take a look!' };
  }
  return { ok: true, msg: `Fennick builds you a ${b.name.toLowerCase()}. It is standing on the farm by morning. Well, by now.` };
}

/** Feed an animal from the bag (hay), once a day. In summer they graze for themselves. */
export function feedAnimal(save, id) {
  const a = (save.animals ?? []).find((x) => x.id === id);
  if (!a) return { ok: false, msg: 'Nobody here by that name.' };
  if (save.season === 1) return { ok: false, msg: `${a.name} is grazing on summer grass today. Save your hay for autumn.` };
  const today = dayIndexOf(save);
  if (a.fed === today) return { ok: false, msg: `${a.name} has eaten today.` };
  if ((save.inventory.hay ?? 0) <= 0) return { ok: false, msg: `${a.name} looks at your empty hands. Hay comes from June's ranch.` };
  save.inventory.hay -= 1;
  if (!save.inventory.hay) delete save.inventory.hay;
  a.fed = today;
  return { ok: true, msg: `You give ${a.name} some hay. Munch munch.` };
}

/** Pet an animal, once a day. */
export function petAnimal(save, id) {
  const a = (save.animals ?? []).find((x) => x.id === id);
  if (!a) return { ok: false, msg: 'Nobody here by that name.' };
  const today = dayIndexOf(save);
  if (a.petted === today) return { ok: false, msg: `${a.name} has had a fuss already today. They look smug.` };
  a.petted = today;
  return { ok: true, msg: `You give ${a.name} a good scratch. They lean into it.` };
}

/** The 2am penalty: 10 percent of coins, never more than 50. */
export function passOutPenalty(coins) {
  return Math.min(PASS_OUT_CAP, Math.floor(coins * 0.1));
}

/**
 * One night passing over the farm. Grows watered crops, withers anything out of
 * season when the season turns, pays the shipping box, clears the watered marks
 * and moves the calendar on. Mutates the save and returns a summary:
 * { lines: string[], payout: number, seasonChanged: boolean }
 * The caller sets the clock and energy for the morning.
 */
export function advanceNight(save) {
  const lines = [];

  // The shipping box pays out first, at the sell prices.
  let payout = 0;
  for (const [item, count] of Object.entries(save.shipping)) {
    const def = ITEMS[item];
    if (!def?.sell || !count) continue;
    const coins = def.sell * count;
    payout += coins;
    lines.push(`You shipped ${count} ${count === 1 ? def.name.toLowerCase() : def.plural}: ${coins} coins.`);
  }
  save.shipping = {};
  save.coins += payout;

  // The calendar moves on.
  save.day += 1;
  let seasonChanged = false;
  if (save.day > DAYS_PER_SEASON) {
    save.day = 1;
    save.season = (save.season + 1) % SEASONS.length;
    if (save.season === 0) save.year += 1;
    seasonChanged = true;
  }

  // Today's weather: rain waters every planted tile, a storm may flatten one.
  const weather = rollWeather(save);
  save.weather = weather;

  // Crops: watered ones grow a night, dry ones pause. Anything not suited to
  // the current season withers where it stands.
  for (const tile of Object.values(save.tiles)) {
    if (tile.crop && !tile.dead) {
      if (!CROPS[tile.crop].seasons.includes(save.season)) {
        tile.dead = true;
      } else if (tile.watered) {
        // Fertiliser gives one extra stage on the first watered night, then it is spent.
        tile.age = (tile.age ?? 0) + (tile.fert ? 2 : 1);
        delete tile.fert;
      }
    }
    tile.watered = false;
  }
  if (weather === 'rain' || weather === 'storm') {
    for (const tile of Object.values(save.tiles)) if (tile.crop && !tile.dead) tile.watered = true;
    lines.push(weather === 'rain' ? 'It is raining. The crops are watered for you today.' : 'A summer storm. The rain has watered everything.');
  }
  if (weather === 'storm' && !save.buildings?.scarecrow) {
    const crops = Object.entries(save.tiles).filter(([, t]) => t.crop && !t.dead);
    if (crops.length) {
      const [, t] = crops[(dayIndexOf(save) * 7) % crops.length];
      delete t.crop; delete t.age; t.watered = false;
      lines.push('The storm flattened one of your crops in the night. A scarecrow from Fennick would have kept the wind off.');
    }
  }
  if (weather === 'snow') lines.push('Snow overnight. The valley is white.');

  // Animals: fed and petted ones are happy, and happy ones give.
  lines.push(...animalsOvernight(save, seasonChanged));

  // Friendships cool a little after a week without a word.
  driftHearts(save);

  // Family milestones: wedding morning, spouse helping out, and baby arriving after a season.
  const todayIdx = dayIndexOf(save);
  if (save.engaged && save.weddingDay && todayIdx >= save.weddingDay && !save.weddingPending) {
    save.weddingPending = true;
    lines.push('The church bells are ringing across the valley. Today is your wedding day in Hollow Square!');
  }
  if (save.spouse) {
    const sName = save.spouse[0].toUpperCase() + save.spouse.slice(1);
    const roll = (todayIdx * 13 + save.spouse.charCodeAt(0)) % 3;
    if (roll === 0) {
      const dry = Object.values(save.tiles).filter((t) => t.crop && !t.dead && !t.watered);
      if (dry.length) {
        for (const t of dry) t.watered = true;
        lines.push(`${sName} woke early and watered the field for you.`);
      }
    } else if (roll === 1 && save.season !== 1 && (save.animals?.length ?? 0) > 0) {
      for (const a of save.animals) a.fed = todayIdx;
      lines.push(`${sName} fed the animals this morning before breakfast.`);
    } else if (roll === 2) {
      const dish = save.buildings?.house2 ? 'turnip_soup' : 'bread';
      save.inventory[dish] = (save.inventory[dish] ?? 0) + 1;
      lines.push(`${sName} tucked a warm ${dish === 'turnip_soup' ? 'bowl of turnip soup' : 'loaf of bread'} into your bag for the day.`);
    }
    if (save.buildings?.house2 && !save.child && save.marriedDay && todayIdx >= save.marriedDay + 14 && !save.babyPending) {
      save.babyPending = true;
      lines.push('Doctor Ines is at the farmhouse door with wonderful news: your baby has arrived!');
    }
  }

  // Soft-lock guard: if the farmer wakes with no live crops, no sellable goods,
  // no seasonal seeds, no animals and not enough coins for the cheapest seed,
  // Pip and Poppy leave a handful of starter seeds on the step.
  const starter = Object.values(CROPS).filter((c) => c.seasons.includes(save.season)).sort((a, b) => a.seedCost - b.seedCost)[0];
  const hasCrop = Object.values(save.tiles).some((t) => t.crop && !t.dead);
  const hasSeeds = Object.entries(save.inventory).some(([k, n]) => n > 0 && ITEMS[k]?.crop && CROPS[ITEMS[k].crop]?.seasons.includes(save.season));
  const hasSellable = Object.entries(save.inventory).some(([k, n]) => n > 0 && (ITEMS[k]?.sell ?? 0) > 0);
  if (starter && save.coins < starter.seedCost && !hasCrop && !hasSeeds && !hasSellable && !(save.animals?.length)) {
    save.inventory[starter.seed] = (save.inventory[starter.seed] ?? 0) + 5;
    lines.push(`Pip and Poppy left 5 ${starter.name.toLowerCase()} seeds on the step with a note: "On the house till the harvest comes in."`);
  }

  return { lines, payout, seasonChanged };
}

/** The first steps guide, in the order a new farmer meets them. The client
 * keeps the friendly words for each step; the server only checks the ids. */
export const GUIDE_STEP_IDS = ['buy', 'hoe', 'plant', 'water', 'sleep', 'harvest', 'ship'];

/** The farmers a player can move in as: two girls and two boys to start.
 *  The name is the one the setup offers before it is changed to anything. */
export const FARMER_LOOKS = [
  { key: 'rosie', name: 'Rosa', gender: 'girl' },
  { key: 'rowan', name: 'Rowan', gender: 'boy' },
  { key: 'ivy', name: 'Ivy', gender: 'girl' },
  { key: 'reed', name: 'Reed', gender: 'boy' },
];

/** A kind check for farmer names, run when a player moves in and again on
 *  the server as a backstop. It is a speed bump, not a tribunal: whole
 *  words are matched so a name like Essex or Grass sails through, and the
 *  strongest few words are caught even when they are hidden inside one. */
const UNKIND_WORDS = ['fuck', 'shit', 'bitch', 'bastard', 'whore', 'slut', 'cunt', 'dick', 'cock', 'pussy', 'porn', 'nigger', 'nigga', 'faggot', 'retard', 'nazi', 'hitler'];
const UNKIND_ANYWHERE = ['fuck', 'cunt', 'nigger', 'nigga', 'faggot'];

export function nameIsKind(name) {
  const leet = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };
  const cleaned = String(name).toLowerCase().split('').map((c) => leet[c] || c).join('');
  const words = cleaned.split(/[^a-z]+/).filter(Boolean);
  if (words.some((w) => UNKIND_WORDS.includes(w))) return false;
  const joined = words.join('');
  return !UNKIND_ANYWHERE.some((w) => joined.includes(w));
}

/** A name folded down for comparing: lower case, accents stripped, so
 *  Rosie, ROSIE and Rosíe all fold to the same word. */
export function nameFold(name) {
  return String(name).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Names the game keeps for its own people, so a farmer cannot move in
 *  under one: Rosie is the florist in Hollow Square, and she was there
 *  first. Checked folded, the way names are compared everywhere here. */
const TAKEN_NAMES = ['rosie'];

export function nameIsTaken(name) {
  return TAKEN_NAMES.includes(nameFold(name));
}

/** Marigold's flower stall. Every price sits above what the shipping box
 *  pays for the same flower, so a bought flower is for giving or keeping,
 *  never for printing coins. Growing your own stays the profitable way. */
export const FLOWER_STALL = [
  { item: 'tulip', price: 90 },
  { item: 'daisy', price: 30 },
  { item: 'sunflower', price: 60 },
];

// Family (Milestone 5): proposals, weddings in Hollow Square, a spouse who moves in,
// and a baby in the nursery. Pure rules shared by the game and its tests.

import { dayIndex, heartsOf, LOVE_INTERESTS } from './hearts.js';
import { nameIsKind, nameIsTaken } from './rules.js';

export const MARRY_HEARTS = 10;
export const ENGAGEMENT_DAYS = 3;
export const BABY_AFTER_DAYS = 14;
export const RING_PRICE = 1000;

/** Each love interest's wedding vow, spoken under the fountain bunting. */
export const VOWS = {
  rosie: 'I will keep our window boxes blooming through every winter, {name}, and I will never stop telling you what the flowers say.',
  kai: 'I am still no good at speeches, {name}. So here is my promise: whatever leans on our farm, I will shore it up beside you.',
  mira: 'I spent half my life reading about home, {name}. Thank you for writing the real one with me.',
  theo: 'No tall tales today, {name}. Just the truest thing I know: I want every morning on this river and every evening by your fire.',
  june: 'I am going to say this loud so the whole valley hears it: {name}, you are my favourite person in Hollow Square, and I am yours for keeps!',
  silas: 'Every road I ever walked was just looking for your porch lamp, {name}. My bag is unpacked for good.',
  amara: 'Two hands on the clay make a steadier vessel, {name}. I promise to build a warm, brave life with you.',
  priya: 'Two threads twisted together never snap, {name}. I will weave our days bright, through every season we get.',
  hana: 'Good things take time, {name}. I am glad to spend the rest of mine pouring tea for two.',
};

/** Build the wedding ceremony script for the morning of the wedding. */
export function weddingScript(who) {
  const vow = VOWS[who] ?? 'I promise to build a warm life with you, {name}.';
  return [
    ['mayor', 'happy', 'Ahem! Dear friends of Hollow Square! We are gathered round the fountain to marry {name} and our very own neighbour!'],
    ['benji', 'sad', 'Excuse me, I promised myself I would not cry into the wedding cake... too late.'],
    [who, 'shy', vow],
    ['you', '', 'For all the seasons to come.'],
    [who, 'happy', 'Let\'s go home, {name}. Our home.'],
  ];
}

/** Can the farmer propose to `who` right now? */
export function canPropose(save, who) {
  if (!LOVE_INTERESTS.includes(who)) return { ok: false, msg: 'They are not someone you can propose to.' };
  if (save.spouse) return { ok: false, msg: 'You are already married.' };
  if (save.engaged) return { ok: false, msg: 'Your wedding is already planned!' };
  if (save.steady !== who) return { ok: false, msg: 'Go steady with them first.' };
  if (heartsOf(save, who) < MARRY_HEARTS) return { ok: false, msg: `You need ${MARRY_HEARTS} full hearts before proposing.` };
  if (!save.buildings?.house2) return { ok: false, msg: 'Ask Fennick at the smithy to extend the farmhouse first, so there is room for two.' };
  if ((save.inventory.ring ?? 0) <= 0) return { ok: false, msg: 'You need a silver band from the smithy to propose.' };
  return { ok: true, msg: '' };
}

/** Offer the silver band and set the wedding date three days ahead. */
export function propose(save, who) {
  const check = canPropose(save, who);
  if (!check.ok) return check;
  save.inventory.ring -= 1;
  if (!save.inventory.ring) delete save.inventory.ring;
  save.engaged = who;
  save.weddingDay = dayIndex(save) + ENGAGEMENT_DAYS;
  return { ok: true, msg: `They said yes! The wedding in Hollow Square is in ${ENGAGEMENT_DAYS} days.` };
}

/** Complete the wedding ceremony: spouse moves in and the married clock begins. */
export function completeWedding(save) {
  const who = save.engaged;
  if (!who || !LOVE_INTERESTS.includes(who)) return { ok: false, msg: 'No wedding scheduled.' };
  save.spouse = who;
  save.steady = who;
  save.marriedDay = dayIndex(save);
  delete save.engaged;
  delete save.weddingDay;
  delete save.weddingPending;
  return { ok: true, spouse: who, msg: 'Married in Hollow Square! Your spouse has moved into the farmhouse.' };
}

/** Name and welcome the baby once the arrival prompt triggers. */
export function welcomeBaby(save, rawName) {
  if (!save.spouse || !save.buildings?.house2) return { ok: false, msg: 'Not yet.' };
  if (save.child) return { ok: false, msg: 'The nursery already has a little one.' };
  const name = String(rawName ?? '').replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 16);
  if (!name) return { ok: false, msg: 'Give the little one a name.' };
  if (!nameIsKind(name) || nameIsTaken(name)) return { ok: false, msg: 'Pick a gentler name for the baby.' };
  save.child = { name, born: dayIndex(save), cuddled: -1 };
  delete save.babyPending;
  return { ok: true, msg: `Welcome to the valley, ${name}!` };
}

/** Rock and cuddle the baby in the nursery once a day; warms your spouse's heart too. */
export function cuddleChild(save) {
  if (!save.child) return { ok: false, msg: 'The cradle is empty.' };
  const today = dayIndex(save);
  const age = Math.max(0, today - save.child.born);
  if (save.child.cuddled === today) {
    return { ok: false, msg: `${save.child.name} is fast asleep (${age} ${age === 1 ? 'day' : 'days'} old).` };
  }
  save.child.cuddled = today;
  if (save.spouse) {
    save.hearts ??= {};
    save.hearts[save.spouse] = Math.min(1000, (save.hearts[save.spouse] ?? 0) + 15);
  }
  return { ok: true, msg: `You rock ${save.child.name} until they giggle and drift back to sleep.` };
}

/** Morning help from a spouse who lives on the farm: deterministic 1-in-3 mornings. */
export function spouseMorningHelp(save, spouseName) {
  if (!save.spouse) return [];
  const today = dayIndex(save);
  const roll = (today * 13 + save.spouse.charCodeAt(0)) % 3;
  if (roll === 0) {
    const dry = Object.values(save.tiles).filter((t) => t.crop && !t.dead && !t.watered);
    if (dry.length) {
      for (const t of dry) t.watered = true;
      return [`${spouseName} woke early and watered the field for you.`];
    }
  }
  if (roll === 1 && save.season !== 1 && (save.animals?.length ?? 0) > 0) {
    for (const a of save.animals) a.fed = today;
    return [`${spouseName} fed the animals this morning before breakfast.`];
  }
  if (roll === 2) {
    const dish = save.buildings?.house2 ? 'turnip_soup' : 'bread';
    save.inventory[dish] = (save.inventory[dish] ?? 0) + 1;
    return [`${spouseName} tucked a warm ${dish === 'turnip_soup' ? 'bowl of turnip soup' : 'loaf of bread'} into your bag for the day.`];
  }
  return [];
}

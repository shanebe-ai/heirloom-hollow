// Hearts and gifts (Milestone 3). Pure rules shared by the game and its tests.
// Code decides every point; the AI only hears how a character feels about it.

export const LOVE_INTERESTS = ['rosie', 'kai', 'mira', 'theo', 'june', 'silas', 'amara', 'priya', 'hana'];
export const POINTS_PER_HEART = 100;
export const MAX_POINTS = 1000;
export const TALK_POINTS = 10;
export const GIFT_POINTS = { loved: 80, liked: 45, neutral: 20, disliked: -20 };
export const BIRTHDAY_TIMES = 5;
export const DRIFT_AFTER_DAYS = 7;
export const DRIFT_POINTS = 10;
export const STEADY_HEARTS = 8;

const SEASON_NAMES = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** What each person loves, likes and can't stand, and their birthday (season 0 to 3, day 1 to 14).
 *  Anything not listed is a kind thought: neutral. Fertiliser is never a good gift. */
export const TASTES = {
  rosie: { loved: ['tulip', 'daisy', 'winterrose', 'berry_jam'], liked: ['sunflower', 'ribbon', 'honey', 'blueberry', 'cranberry_tart'], disliked: ['potato'], birthday: [0, 9] },
  kai: { loved: ['pie', 'potato', 'pumpkin', 'corn_chowder', 'grilled_fish'], liked: ['bread', 'clay_cup', 'corn', 'yam', 'omelette'], disliked: ['daisy', 'ribbon'], birthday: [3, 4] },
  mira: { loved: ['book', 'strawberry', 'winterrose', 'cranberry_tart'], liked: ['honey', 'sunflower', 'cranberry', 'blueberry', 'berry_jam'], disliked: ['turnip'], birthday: [2, 11] },
  theo: { loved: ['pie', 'honey', 'melon', 'trout', 'pike', 'fish_pie'], liked: ['potato', 'strawberry', 'corn', 'egg', 'perch', 'sunfish', 'grilled_fish'], disliked: ['book', 'ribbon'], birthday: [1, 6] },
  june: { loved: ['potato', 'turnip', 'milk', 'egg', 'omelette', 'corn_chowder'], liked: ['bread', 'pie', 'sunflower', 'corn', 'pumpkin', 'turnip_soup'], disliked: ['ribbon', 'tulip'], birthday: [1, 13] },
  silas: { loved: ['honey', 'sunflower', 'cranberry', 'roasted_yam'], liked: ['book', 'bread', 'yam', 'winterrose', 'winter_stew'], disliked: ['turnip'], birthday: [2, 3] },
  amara: { loved: ['strawberry', 'sunflower', 'eggplant', 'roasted_yam'], liked: ['clay_cup', 'honey', 'tomato', 'pumpkin', 'omelette'], disliked: ['ribbon'], birthday: [0, 5] },
  priya: { loved: ['ribbon', 'tulip', 'winterrose', 'blueberry', 'berry_jam'], liked: ['daisy', 'strawberry', 'melon', 'cranberry_tart'], disliked: ['potato'], birthday: [3, 10] },
  hana: { loved: ['honey', 'clay_cup', 'winterrose', 'snowpea', 'winter_stew', 'carp'], liked: ['strawberry', 'book', 'radish', 'kale', 'turnip_soup'], disliked: ['pie'], birthday: [3, 1] },
  mayor: { loved: ['pie', 'pumpkin', 'blue_ribbon', 'pumpkin_pie'], liked: ['bread', 'sunflower', 'melon', 'milk', 'corn_chowder'], disliked: ['turnip'], birthday: [0, 2] },
  pip: { loved: ['strawberry', 'melon', 'berry_jam'], liked: ['pie', 'honey', 'blueberry', 'corn', 'omelette'], disliked: ['book'], birthday: [1, 8] },
  poppy: { loved: ['ribbon', 'cranberry', 'cranberry_tart'], liked: ['strawberry', 'book', 'snowpea', 'radish', 'turnip_soup'], disliked: ['potato'], birthday: [1, 8] },
  fennick: { loved: ['bread', 'yam', 'winter_stew', 'grilled_fish'], liked: ['potato', 'honey', 'pumpkin', 'egg', 'corn_chowder'], disliked: ['tulip'], birthday: [2, 7] },
  ines: { loved: ['strawberry', 'kale', 'winter_stew', 'turnip_soup'], liked: ['turnip', 'potato', 'book', 'snowpea', 'radish', 'tomato', 'grilled_fish'], disliked: ['pie'], birthday: [3, 12] },
  tibbs: { loved: ['tulip', 'egg', 'milk', 'pumpkin_pie', 'fish_pie'], liked: ['honey', 'clay_cup', 'pumpkin', 'blueberry', 'cranberry', 'omelette'], disliked: ['turnip'], birthday: [2, 1] },
  wren: { loved: ['pie', 'melon', 'minnow', 'sunfish'], liked: ['strawberry', 'honey', 'blueberry', 'corn', 'berry_jam'], disliked: ['turnip', 'book', 'kale'], birthday: [1, 2] },
  ollie: { loved: ['bread', 'tomato', 'omelette'], liked: ['pie', 'book', 'egg', 'corn', 'roasted_yam'], disliked: ['tulip'], birthday: [0, 12] },
  clementine: { loved: ['sunflower', 'winterrose', 'pumpkin_pie'], liked: ['ribbon', 'tulip', 'book', 'yam', 'cranberry', 'milk', 'turnip_soup'], disliked: ['potato'], birthday: [2, 13] },
  benji: { loved: ['honey', 'egg', 'milk', 'pumpkin', 'pumpkin_pie', 'cranberry_tart'], liked: ['strawberry', 'potato', 'blueberry', 'cranberry', 'berry_jam'], disliked: ['bread'], birthday: [3, 7] },
  gull: { loved: ['pie', 'radish', 'pike', 'carp', 'fish_pie', 'grilled_fish'], liked: ['potato', 'bread', 'yam', 'corn', 'trout', 'perch', 'minnow'], disliked: ['tulip', 'daisy'], birthday: [1, 11] },
  lottie: { loved: ['book', 'blueberry', 'berry_jam'], liked: ['daisy', 'ribbon', 'tomato', 'snowpea', 'turnip_soup'], disliked: ['turnip'], birthday: [0, 7] },
  hugo: { loved: ['sunflower', 'melon', 'roasted_yam'], liked: ['daisy', 'tulip', 'winterrose', 'blueberry', 'cranberry_tart'], disliked: ['honey'], birthday: [1, 4] },
  jed: { loved: ['potato', 'corn', 'corn_chowder', 'grilled_fish'], liked: ['bread', 'pie', 'egg', 'milk', 'yam', 'omelette'], disliked: ['ribbon'], birthday: [2, 9] },
  marigold: { loved: ['clay_cup', 'winterrose', 'cranberry_tart'], liked: ['strawberry', 'honey', 'melon', 'eggplant', 'berry_jam'], disliked: ['daisy'], birthday: [0, 13] },
};

/** A count of days since the farm began, for daily rules and drift. */
export function dayIndex(save) {
  return (save.year - 1) * 56 + save.season * 14 + save.day;
}

export function heartsOf(save, who) {
  return Math.floor((save.hearts?.[who] ?? 0) / POINTS_PER_HEART);
}

export function tasteOf(who, item) {
  const t = TASTES[who];
  if (!t) return 'neutral';
  if (item === 'fertiliser') return 'disliked';
  if (t.loved.includes(item)) return 'loved';
  if (t.liked.includes(item)) return 'liked';
  if (t.disliked.includes(item)) return 'disliked';
  return 'neutral';
}

export function isBirthday(save, who) {
  const b = TASTES[who]?.birthday;
  return !!b && b[0] === save.season && b[1] === save.day;
}

export function birthdayText(who) {
  const b = TASTES[who]?.birthday;
  return b ? `${SEASON_NAMES[b[0]]} ${b[1]}` : '';
}

/** Birthdays happening today, or the next upcoming one in the current season. */
export function seasonBirthdays(season, day) {
  const today = [];
  let nextDay = Infinity;
  const next = [];
  for (const [who, t] of Object.entries(TASTES)) {
    const [bs, bd] = t.birthday;
    if (bs !== season) continue;
    if (bd === day) today.push(who);
    else if (bd > day) {
      if (bd < nextDay) { nextDay = bd; next.length = 0; next.push(who); }
      else if (bd === nextDay) next.push(who);
    }
  }
  return { today, nextDay: Number.isFinite(nextDay) ? nextDay : null, next };
}

function addPoints(save, who, n) {
  save.hearts ??= {};
  const before = heartsOf(save, who);
  save.hearts[who] = Math.max(0, Math.min(MAX_POINTS, (save.hearts[who] ?? 0) + n));
  return heartsOf(save, who) - before;
}

/** The first chat with someone each day is worth a little. Returns hearts gained (usually 0). */
export function talkedTo(save, who) {
  if (!TASTES[who]) return 0;
  save.talked ??= {};
  const today = dayIndex(save);
  if (save.talked[who] === today) return 0;
  save.talked[who] = today;
  return addPoints(save, who, TALK_POINTS);
}

/** Can this person be given something today? */
export function canGift(save, who) {
  return !!TASTES[who] && save.gifted?.[who] !== dayIndex(save);
}

/** Give one item from the bag. Code decides the points; the AI only hears the taste. */
export function giveGift(save, who, item) {
  if (!TASTES[who]) return { ok: false, msg: 'They cannot take that.' };
  if (item === 'ring') return { ok: false, msg: 'Use the Propose button to offer the silver band.' };
  if (!canGift(save, who)) return { ok: false, msg: 'One gift a day each. Come back tomorrow.' };
  if ((save.inventory[item] ?? 0) <= 0) return { ok: false, msg: 'You do not have that.' };
  save.inventory[item] -= 1;
  if (!save.inventory[item]) delete save.inventory[item];
  save.gifted ??= {};
  save.gifted[who] = dayIndex(save);
  const taste = tasteOf(who, item);
  const birthday = isBirthday(save, who);
  const points = GIFT_POINTS[taste] * (birthday ? BIRTHDAY_TIMES : 1);
  const gained = addPoints(save, who, points);
  return { ok: true, taste, birthday, points, gained, hearts: heartsOf(save, who) };
}

/** Overnight: a week without a word lets a friendship cool a little, never below its last whole heart. */
export function driftHearts(save) {
  const today = dayIndex(save);
  for (const who of Object.keys(save.hearts ?? {})) {
    const last = save.talked?.[who] ?? 0;
    if (today - last < DRIFT_AFTER_DAYS) continue;
    const pts = save.hearts[who];
    const floor = Math.floor(pts / POINTS_PER_HEART) * POINTS_PER_HEART;
    save.hearts[who] = Math.max(floor, pts - DRIFT_POINTS);
  }
}

/** How the AI is told where they stand, in plain words. */
export function heartWords(save, who) {
  const h = heartsOf(save, who);
  if (save.spouse === who) return 'You are married to the farmer and live together at Hazel\'s farm. You love them dearly.';
  if (save.engaged === who) return 'You are engaged to the farmer and thrilled for your wedding in Hollow Square.';
  if (save.steady === who) return 'You are going steady with the farmer. You are sweet on them and it shows.';
  if (h >= 8 && LOVE_INTERESTS.includes(who)) return 'You are sweet on the farmer, though you would never say it outright.';
  if (h >= 6) return 'The farmer is a close friend.';
  if (h >= 3) return 'The farmer is a friend.';
  if (h >= 1) return 'You are getting to know the farmer and you like them.';
  return 'You have only just met the farmer.';
}

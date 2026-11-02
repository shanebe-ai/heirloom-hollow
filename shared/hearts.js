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

/** What each person loves, likes and can't stand, and their birthday (season 0 to 3, day 1 to 14).
 *  Anything not listed is a kind thought: neutral. Fertiliser is never a good gift. */
export const TASTES = {
  rosie: { loved: ['tulip', 'daisy'], liked: ['sunflower', 'ribbon', 'honey'], disliked: ['potato'], birthday: [0, 9] },
  kai: { loved: ['pie', 'potato'], liked: ['bread', 'clay_cup'], disliked: ['daisy', 'ribbon'], birthday: [3, 4] },
  mira: { loved: ['book', 'strawberry'], liked: ['honey', 'sunflower'], disliked: ['turnip'], birthday: [2, 11] },
  theo: { loved: ['pie', 'honey'], liked: ['potato', 'strawberry'], disliked: ['book', 'ribbon'], birthday: [1, 6] },
  june: { loved: ['potato', 'turnip'], liked: ['bread', 'pie', 'sunflower'], disliked: ['ribbon', 'tulip'], birthday: [1, 13] },
  silas: { loved: ['honey', 'sunflower'], liked: ['book', 'bread'], disliked: ['turnip'], birthday: [2, 3] },
  amara: { loved: ['strawberry', 'sunflower'], liked: ['clay_cup', 'honey'], disliked: ['ribbon'], birthday: [0, 5] },
  priya: { loved: ['ribbon', 'tulip'], liked: ['daisy', 'strawberry'], disliked: ['potato'], birthday: [3, 10] },
  hana: { loved: ['honey', 'clay_cup'], liked: ['strawberry', 'book'], disliked: ['pie'], birthday: [3, 1] },
  mayor: { loved: ['pie'], liked: ['bread', 'sunflower'], disliked: ['turnip'], birthday: [0, 2] },
  pip: { loved: ['strawberry'], liked: ['pie', 'honey'], disliked: ['book'], birthday: [1, 8] },
  poppy: { loved: ['ribbon'], liked: ['strawberry', 'book'], disliked: ['potato'], birthday: [1, 8] },
  fennick: { loved: ['bread'], liked: ['potato', 'honey'], disliked: ['tulip'], birthday: [2, 7] },
  ines: { loved: ['strawberry'], liked: ['turnip', 'potato', 'book'], disliked: ['pie'], birthday: [3, 12] },
  tibbs: { loved: ['tulip'], liked: ['honey', 'clay_cup'], disliked: ['turnip'], birthday: [2, 1] },
  wren: { loved: ['pie'], liked: ['strawberry', 'honey'], disliked: ['turnip', 'book'], birthday: [1, 2] },
  ollie: { loved: ['bread'], liked: ['pie', 'book'], disliked: ['tulip'], birthday: [0, 12] },
  clementine: { loved: ['sunflower'], liked: ['ribbon', 'tulip', 'book'], disliked: ['potato'], birthday: [2, 13] },
  benji: { loved: ['honey'], liked: ['strawberry', 'potato'], disliked: ['bread'], birthday: [3, 7] },
  gull: { loved: ['pie'], liked: ['potato', 'bread'], disliked: ['tulip', 'daisy'], birthday: [1, 11] },
  lottie: { loved: ['book'], liked: ['daisy', 'ribbon'], disliked: ['turnip'], birthday: [0, 7] },
  hugo: { loved: ['sunflower'], liked: ['daisy', 'tulip'], disliked: ['honey'], birthday: [1, 4] },
  jed: { loved: ['potato'], liked: ['bread', 'pie'], disliked: ['ribbon'], birthday: [2, 9] },
  marigold: { loved: ['clay_cup'], liked: ['strawberry', 'honey'], disliked: ['daisy'], birthday: [0, 13] },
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
  if (save.steady === who) return 'You are going steady with the farmer. You are sweet on them and it shows.';
  if (h >= 8 && LOVE_INTERESTS.includes(who)) return 'You are sweet on the farmer, though you would never say it outright.';
  if (h >= 6) return 'The farmer is a close friend.';
  if (h >= 3) return 'The farmer is a friend.';
  if (h >= 1) return 'You are getting to know the farmer and you like them.';
  return 'You have only just met the farmer.';
}

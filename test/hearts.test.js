// Hearts, gifts, scenes and going steady (Milestone 3).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { newSave, advanceNight, ITEMS } from '../shared/rules.js';
import { TASTES, LOVE_INTERESTS, talkedTo, giveGift, canGift, heartsOf, tasteOf, isBirthday, driftHearts, heartWords } from '../shared/hearts.js';
import { SCENES, sceneFor } from '../shared/scenes.js';
import { buyToCarry, eatFromBag } from '../shared/town.js';
import { whereIs, PEOPLE } from '../shared/schedules.js';
import { validateSave } from '../server/farms.js';
import { buildPrompt, standingLine, giftLine } from '../server/talk.js';

const at = (h, m = 0) => h * 60 + m;
const withItems = (items) => { const s = newSave(); Object.assign(s.inventory, items); return s; };

test('everyone has tastes and a birthday; every gift item exists; every scene portrait exists', () => {
  const portraits = new Set(readdirSync(new URL('../art/portraits/', import.meta.url)));
  assert.deepEqual(Object.keys(TASTES).sort(), [...PEOPLE].sort());
  for (const [who, t] of Object.entries(TASTES)) {
    for (const item of [...t.loved, ...t.liked, ...t.disliked]) assert.ok(ITEMS[item], `${who}: ${item}`);
    assert.ok(t.birthday[0] >= 0 && t.birthday[0] <= 3 && t.birthday[1] >= 1 && t.birthday[1] <= 14, who);
  }
  for (const s of SCENES) {
    for (const [speaker, mood] of [...s.lines, ...(s.yes ?? []), ...(s.no ?? [])]) {
      if (speaker !== 'you') assert.ok(portraits.has(`${speaker}_${mood || 'neutral'}.png`), `${s.id}: ${speaker}_${mood}`);
    }
  }
});

test('there are 36 love interest scenes and 15 thank you scenes, with no dash characters', () => {
  assert.equal(SCENES.filter((s) => LOVE_INTERESTS.includes(s.who)).length, 36);
  assert.equal(SCENES.filter((s) => !LOVE_INTERESTS.includes(s.who)).length, 15);
  assert.equal(SCENES.filter((s) => s.steady).length, 9);
  for (const s of SCENES) for (const [, , text] of [...s.lines, ...(s.yes ?? []), ...(s.no ?? [])]) assert.doesNotMatch(text, /\s[-–—]\s|—|–/, s.id);
});

test('talking counts once a day', () => {
  const s = newSave();
  talkedTo(s, 'mira');
  talkedTo(s, 'mira');
  assert.equal(s.hearts.mira, 10);
  advanceNight(s);
  talkedTo(s, 'mira');
  assert.equal(s.hearts.mira, 20);
  assert.equal(talkedTo(s, 'nobody'), 0);
});

test('gifts: code decides the points by taste, one a day each, birthdays count five times', () => {
  const s = withItems({ book: 2, turnip: 1, fertiliser: 1, potato: 1 });
  assert.equal(tasteOf('mira', 'book'), 'loved');
  assert.equal(tasteOf('mira', 'turnip'), 'disliked');
  assert.equal(tasteOf('kai', 'fertiliser'), 'disliked');
  assert.equal(tasteOf('kai', 'seed_turnip'), 'neutral');
  const r = giveGift(s, 'mira', 'book');
  assert.equal(r.ok, true);
  assert.equal(r.taste, 'loved');
  assert.equal(s.hearts.mira, 80);
  assert.equal(s.inventory.book, 1);
  assert.equal(canGift(s, 'mira'), false);
  assert.equal(giveGift(s, 'mira', 'book').ok, false);
  assert.equal(giveGift(s, 'kai', 'turnip').taste, 'neutral');
  assert.equal(s.hearts.kai, 20);
  assert.equal(giveGift(s, 'theo', 'cheese').ok, false, 'not in the bag');
  // Mira's birthday is Autumn 11.
  const b = withItems({ book: 1 });
  b.season = 2; b.day = 11;
  assert.ok(isBirthday(b, 'mira'));
  assert.equal(giveGift(b, 'mira', 'book').points, 400);
  assert.equal(heartsOf(b, 'mira'), 4);
  const d = withItems({ fertiliser: 1 });
  d.hearts = { june: 50 };
  giveGift(d, 'june', 'fertiliser');
  assert.equal(d.hearts.june, 30);
});

test('a week without a word cools a friendship, never below its last whole heart', () => {
  const s = newSave();
  s.hearts = { hana: 350 };
  s.talked = { hana: 1 };
  for (let i = 0; i < 6; i++) advanceNight(s);
  assert.equal(s.hearts.hana, 350, 'six days is fine');
  advanceNight(s);
  assert.equal(s.hearts.hana, 340);
  for (let i = 0; i < 20; i++) advanceNight(s);
  assert.equal(s.hearts.hana, 300);
  driftHearts(s);
  assert.equal(s.hearts.hana, 300);
});

test('scenes play in order, only in their places, once each; the 8 heart steady scene skips if going steady already', () => {
  const s = newSave();
  s.hearts = { mira: 650 };
  assert.equal(sceneFor(s, 'mira', 'cafe'), null, 'not in her places');
  assert.equal(sceneFor(s, 'mira', 'library').id, 'mira2');
  s.scenesSeen = ['mira2'];
  assert.equal(sceneFor(s, 'mira', 'bench_n').id, 'mira4');
  s.scenesSeen.push('mira4', 'mira6');
  assert.equal(sceneFor(s, 'mira', 'library'), null, 'mira8 needs 8 hearts');
  s.hearts.mira = 800;
  assert.equal(sceneFor(s, 'mira', 'library').id, 'mira8');
  s.steady = 'theo';
  assert.equal(sceneFor(s, 'mira', 'library'), null);
  assert.equal(sceneFor(s, 'mira', 'farm_b'), null, 'still nothing on the farm either');
  const t = newSave();
  t.hearts = { gull: 500 };
  assert.equal(sceneFor(t, 'gull', 'dock').id, 'gull5', 'thank you scenes play anywhere');
});

test('the AI hears standing and gifts in words; the game decides the taste', () => {
  assert.match(standingLine('mira', { hearts: 9 }), /sweet on the farmer/);
  assert.match(standingLine('mayor', { hearts: 9 }), /close friend/);
  assert.match(standingLine('mira', { hearts: 2, steady: true }), /going steady/);
  assert.match(standingLine('kai', {}), /only just met/);
  assert.match(giftLine('mira', { gift: 'book' }), /storybook\. You LOVE it/);
  assert.match(giftLine('mira', { gift: 'turnip' }), /do not like it/);
  assert.equal(giftLine('mira', { gift: 'diamond' }), '');
  const p = buildPrompt('hana', '', [], { gift: 'honey', birthday: true, hearts: 4 });
  assert.match(p.user, /jar of honey\. You LOVE it[\s\S]*birthday/);
  assert.match(p.system, /The farmer is a friend/);
  assert.match(heartWords({ hearts: { hana: 900 }, steady: 'hana' }, 'hana'), /going steady/);
});

test('take away food and shop gifts: bought to carry, eaten from the bag under the same daily rules', () => {
  const s = newSave();
  s.minutes = at(12); s.day = 2; s.energy = 20;
  assert.ok(buyToCarry(s, 'pie').ok);
  assert.ok(buyToCarry(s, 'pie').ok);
  assert.equal(s.inventory.pie, 2);
  assert.equal(s.coins, 340);
  assert.ok(eatFromBag(s, 'pie').ok);
  assert.equal(s.energy, 70);
  assert.equal(eatFromBag(s, 'pie').ok, false, 'pie is once a day');
  assert.ok(buyToCarry(s, 'book').ok, 'the library sells storybooks');
  assert.ok(buyToCarry(s, 'clay_cup').ok);
  s.minutes = at(20);
  assert.equal(buyToCarry(s, 'ribbon').ok, false, 'the weaving shop is shut');
  assert.equal(buyToCarry(s, 'turnip').ok, false);
});

test('going steady brings them to the farm in the evening', () => {
  assert.equal(whereIs('kai', at(17), 2).at, 'smithy');
  const w = whereIs('kai', at(17), 2, 0, 1, 'kai');
  assert.equal(w.scene, 'farm');
  assert.match(w.doing, /going steady/);
  assert.equal(whereIs('kai', at(19), 2, 0, 1, 'kai').at, 'cafe_left', 'back to his evening after the visit');
});

test('saves keep hearts, gifts, scenes and who you are going steady with, and refuse junk', () => {
  const s = newSave();
  s.hearts = { mira: 450, nobody: 5, kai: 2000 };
  s.talked = { mira: 3 };
  s.gifted = { mira: 3 };
  s.scenesSeen = ['mira2', 'made_up'];
  s.steady = 'mira';
  s.steadyDeclined = { kai: 5, nobody: 2 };
  const v = validateSave(s);
  assert.deepEqual(v.hearts, { mira: 450 });
  assert.deepEqual(v.talked, { mira: 3 });
  assert.deepEqual(v.scenesSeen, ['mira2']);
  assert.equal(v.steady, 'mira');
  assert.deepEqual(v.steadyDeclined, { kai: 5 });
  assert.equal(validateSave({ ...s, steady: 'mayor' }).steady, undefined, 'only love interests go steady');
  assert.ok(validateSave(newSave()), 'old saves still load');
});

test('Milestone 4 items appear in tastes, birthdays are queryable, scenes stay in their places, and Not now cools down after 7 days', async () => {
  const { birthdayText, seasonBirthdays, dayIndex } = await import('../shared/hearts.js');
  const allTasted = new Set(Object.values(TASTES).flatMap((t) => [...t.loved, ...t.liked, ...t.disliked]));
  for (const item of ['tomato', 'corn', 'blueberry', 'melon', 'pumpkin', 'eggplant', 'cranberry', 'yam', 'kale', 'snowpea', 'radish', 'winterrose', 'egg', 'milk', 'blue_ribbon']) {
    assert.ok(allTasted.has(item), `${item} should appear in villager tastes`);
  }
  assert.equal(birthdayText('rosie'), 'Spring 9');
  assert.deepEqual(seasonBirthdays(0, 9).today, ['rosie']);
  assert.deepEqual(seasonBirthdays(1, 8).today.sort(), ['pip', 'poppy']);
  // Location-specific scenes do not fire at farm_* spots.
  const s = newSave();
  s.hearts = { theo: 800 };
  s.scenesSeen = ['theo2', 'theo4', 'theo6'];
  assert.equal(sceneFor(s, 'theo', 'farm_a'), null);
  assert.equal(sceneFor(s, 'theo', 'dock_w').id, 'theo8');
  // Declining with "Not now" cools down for 7 days, then re-offers.
  s.steadyDeclined = { theo: dayIndex(s) };
  assert.equal(sceneFor(s, 'theo', 'dock_w'), null);
  s.day += 6;
  assert.equal(sceneFor(s, 'theo', 'dock_w'), null);
  s.day += 1;
  assert.equal(sceneFor(s, 'theo', 'dock_w').id, 'theo8');
});

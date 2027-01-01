// Weather, crops for every season, farm buildings, animals and the Flower Festival (Milestone 4).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newSave, advanceNight, rollWeather, CROPS, ITEMS, WEATHERS, buyAnimal, buyBuilding, feedAnimal, petAnimal } from '../shared/rules.js';
import { enterContest, askToDance, scoreBouquet, festivalOn, FESTIVAL } from '../shared/festival.js';
import { isOpen, buyAtStore } from '../shared/town.js';
import { whereIs, PEOPLE } from '../shared/schedules.js';
import { validateSave } from '../server/farms.js';

const at = (h, m = 0) => h * 60 + m;
const dayOf = (season, day, year = 1) => { const s = newSave(); s.season = season; s.day = day; s.year = year; return s; };
/** The first day of a season that rolls the wanted weather. */
function findDay(season, want, year = 1) {
  for (let y = year; y < year + 4; y++) for (let d = 2; d <= 14; d++) {
    const s = dayOf(season, d, y);
    if (rollWeather(s) === want) return s;
  }
  throw new Error(`no ${want} in season ${season}`);
}

test('every season has four crops, each with seeds and produce that exist', () => {
  for (let season = 0; season < 4; season++) {
    const crops = Object.values(CROPS).filter((c) => c.seasons.includes(season));
    assert.ok(crops.length >= 4, `season ${season}`);
    for (const c of crops) { assert.ok(ITEMS[c.seed], c.seed); assert.ok(ITEMS[c.item ?? c.id] || ITEMS[Object.keys(CROPS).find((k) => CROPS[k] === c)], c.seed); }
  }
});

test('weather: always a real kind, fair in the first week, the same on every phone, snow only in winter', () => {
  for (let d = 1; d <= 7; d++) assert.equal(rollWeather(dayOf(0, d)), 'sunny');
  for (let season = 0; season < 4; season++) for (let d = 1; d <= 14; d++) {
    const w = rollWeather(dayOf(season, d, 2));
    assert.ok(WEATHERS.includes(w));
    assert.equal(rollWeather(dayOf(season, d, 2)), w);
    if (season !== 3) assert.notEqual(w, 'snow');
    if (w === 'storm') assert.equal(season, 1);
  }
});

test('rain waters the field for you', () => {
  const s = findDay(0, 'rain', 2);
  s.day -= 1; // the night before the rain
  s.tiles = { '12,4': { tilled: true, crop: 'turnip', age: 0, watered: false } };
  const before = rollWeather({ ...s, day: s.day + 1 });
  assert.equal(before, 'rain');
  const r = advanceNight(s);
  assert.equal(s.weather, 'rain');
  assert.equal(s.tiles['12,4'].watered, true);
  assert.ok(r.lines.some((l) => /raining/.test(l)));
});

test('a storm flattens one crop, unless a scarecrow stands guard', () => {
  const plant = (s) => { s.tiles = { '12,4': { tilled: true, crop: 'tomato', age: 1 }, '13,4': { tilled: true, crop: 'corn', age: 1 } }; };
  const a = findDay(1, 'storm', 2); a.day -= 1; plant(a);
  advanceNight(a);
  assert.equal(Object.values(a.tiles).filter((t) => t.crop).length, 1);
  const b = findDay(1, 'storm', 2); b.day -= 1; plant(b); b.buildings = { scarecrow: true };
  advanceNight(b);
  assert.equal(Object.values(b.tiles).filter((t) => t.crop).length, 2);
});

test('the store only sells seeds for the season', () => {
  const s = newSave();
  s.minutes = at(10); s.day = 2;
  assert.ok(buyAtStore(s, 'seed_turnip').ok);
  assert.equal(buyAtStore(s, 'seed_tomato').ok, false);
  s.season = 1;
  assert.ok(buyAtStore(s, 'seed_tomato').ok);
});

test('Fennick builds, June sells young animals, and they need feeding and a fuss', () => {
  const s = newSave();
  s.coins = 5000;
  assert.equal(buyAnimal(s, 'hen', 'Dot').ok, false, 'no coop yet');
  assert.ok(buyBuilding(s, 'coop').ok);
  assert.equal(buyBuilding(s, 'coop').ok, false);
  assert.equal(s.coins, 3000);
  const r = buyAnimal(s, 'hen', 'Dot<script>');
  assert.ok(r.ok);
  const dot = s.animals[0];
  assert.equal(dot.name, 'Dotscript');
  assert.equal(feedAnimal(s, dot.id).ok, false, 'no hay');
  s.inventory.hay = 5;
  // Three days to grow, then an egg each morning she is fed and happy.
  for (let d = 0; d < 4; d++) {
    assert.ok(feedAnimal(s, dot.id).ok);
    assert.equal(feedAnimal(s, dot.id).ok, false, 'once a day');
    assert.ok(petAnimal(s, dot.id).ok);
    advanceNight(s);
  }
  assert.equal(s.inventory.egg, 1);
  assert.ok(dot.happy > 60);
  // A day without food: no egg, and she is grumpier.
  const was = dot.happy;
  advanceNight(s);
  assert.ok(dot.happy < was);
  assert.equal(s.inventory.egg, 1);
  s.coins = 99999;
  for (let i = 0; i < 3; i++) assert.ok(buyAnimal(s, 'hen', `H${i}`).ok);
  assert.equal(buyAnimal(s, 'hen', 'Too many').ok, false, 'the coop holds four');
  assert.equal(buyAnimal(s, 'cow', 'Bess').ok, false, 'no barn');
});

test('the Flower Festival: shops shut, everyone in the square, a contest and a dance', () => {
  const s = dayOf(0, 14);
  s.minutes = at(11);
  assert.ok(festivalOn(s));
  assert.equal(isOpen('store', s.minutes, s.day, s.season), false);
  assert.equal(isOpen('store', s.minutes, 13, 0), true);
  const inSquare = PEOPLE.filter((p) => whereIs(p, s.minutes, 14, 0, 1)?.scene === 'town').length;
  assert.ok(inSquare >= PEOPLE.length - 2, `${inSquare} in town`);
  assert.equal(scoreBouquet(['daisy', 'tulip', 'sunflower']), 12);
  assert.equal(scoreBouquet(['daisy', 'daisy', 'daisy']), 5);
  s.inventory = { daisy: 1, tulip: 1, sunflower: 1 };
  const coins = s.coins;
  const r = enterContest(s, ['daisy', 'tulip', 'sunflower']);
  assert.equal(r.place, 0);
  assert.equal(s.coins, coins + 500);
  assert.equal(s.inventory.blue_ribbon, 1);
  assert.equal(s.inventory.daisy, undefined);
  assert.equal(enterContest(s, ['daisy', 'tulip', 'sunflower']).ok, false, 'once a year');
  assert.equal(askToDance(s, 'mira').ok, false, 'not before 3pm');
  s.minutes = FESTIVAL.dance;
  s.hearts = { mira: 300, kai: 450 };
  assert.equal(askToDance(s, 'mira').yes, false);
  assert.equal(askToDance(s, 'kai').yes, true);
  assert.equal(s.hearts.kai, 500);
  assert.equal(askToDance(s, 'kai').ok, false, 'one dance a year');
  s.minutes = at(17);
  assert.equal(festivalOn(s), false);
});

test('in rain people head indoors', () => {
  const sunny = PEOPLE.filter((p) => whereIs(p, at(13), 9, 0, 1, '', 'sunny')?.at?.startsWith('bench')).length;
  const wet = PEOPLE.filter((p) => whereIs(p, at(13), 9, 0, 1, '', 'rain')?.at?.startsWith('bench')).length;
  assert.ok(wet <= sunny);
  assert.equal(wet, 0);
});

test('saves keep weather, buildings, animals and festivals, and refuse junk', () => {
  const s = newSave();
  s.weather = 'snow';
  s.buildings = { coop: true, castle: true };
  s.animals = [{ id: 'hen1', kind: 'hen', name: 'Dot', happy: 70, age: 2, fed: 3, petted: 3 }, { id: 'x', kind: 'dragon', name: 'Ember' }];
  s.festivalsDone = ['1-contest', 'bogus'];
  const v = validateSave(s);
  assert.equal(v.weather, 'snow');
  assert.deepEqual(v.buildings, { coop: true });
  assert.equal(v.animals.length, 1);
  assert.deepEqual(v.festivalsDone, ['1-contest']);
  assert.equal(validateSave({ ...s, weather: 'meteors' }).weather, undefined);
});

test('the AI hears the weather and the festival in words', async () => {
  const { placeLine } = await import('../server/talk.js');
  assert.match(placeLine('kai', { minutes: at(11), day: 3, season: 'Summer', weather: 'storm' }), /summer storm/);
  assert.match(placeLine('kai', { minutes: at(11), day: 14, season: 'Spring', weather: 'sunny' }), /Flower Festival/);
  assert.doesNotMatch(placeLine('kai', { minutes: at(11), day: 3, season: 'Spring', weather: 'constructor' }), /undefined|function/);
});

test('Summer grazing includes Summer 14, refuses hay waste in Summer, and Flower Festival is always fair', () => {
  const s = dayOf(1, 14, 2); // Summer 14
  s.buildings = { coop: true };
  s.animals = [{ id: 'h1', kind: 'hen', name: 'Dot', happy: 60, age: 4, fed: -1, petted: -1 }];
  s.inventory.hay = 3;
  assert.equal(feedAnimal(s, 'h1').ok, false, 'summer grazing refuses hay');
  assert.equal(s.inventory.hay, 3);
  const r = advanceNight(s); // Summer 14 -> Autumn 1
  assert.equal(s.season, 2);
  assert.equal(s.inventory.egg, 1, 'hen grazed on Summer 14 and laid an egg on Autumn 1');
  assert.ok(!r.lines.some((l) => /went hungry/.test(l)));
  // Flower Festival day (Spring 14) is always sunny in any year.
  for (let y = 1; y <= 6; y++) assert.equal(rollWeather(dayOf(0, 14, y)), 'sunny');
});

test('in rain/snow Rosie and Wren shelter in town midday, storms keep farm strollers home, and animal names are sanitized on save', () => {
  assert.equal(whereIs('rosie', at(13), 9, 0, 1, '', 'rain').at, 'cafe_left');
  assert.equal(whereIs('wren', at(13), 9, 3, 1, '', 'snow').at, 'library_left');
  // Random strollers stay in during summer storms.
  const anyStroller = PEOPLE.some((p) => whereIs(p, at(11), 3, 1, 2, '', 'storm').scene === 'farm' && p !== 'marigold');
  assert.equal(anyStroller, false);
  // validateSave strips HTML characters from animal names.
  const s = newSave();
  s.animals = [{ id: 'h1', kind: 'hen', name: '<b>Dot</b>', happy: 60, age: 1, fed: -1, petted: -1 }];
  const v = validateSave(s);
  assert.equal(v.animals[0].name, 'bDotb');
});

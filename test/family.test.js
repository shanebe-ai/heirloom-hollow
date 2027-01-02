import test from 'node:test';
import assert from 'node:assert/strict';
import { newSave, advanceNight, rollWeather, buyBuilding, ITEMS, FARM_BUILDINGS, SEASONS } from '../shared/rules.js';
import { FISH, FISH_KEYS, FISH_ENERGY, rollCatch, finishCast } from '../shared/fishing.js';
import { RECIPES, RECIPE_KEYS, canCook, cookRecipe } from '../shared/cooking.js';
import {
  MARRY_HEARTS, ENGAGEMENT_DAYS, BABY_AFTER_DAYS, RING_PRICE, VOWS,
  weddingScript, canPropose, propose, completeWedding, welcomeBaby, cuddleChild, spouseMorningHelp,
} from '../shared/family.js';
import { buyAtStore, buyRing, eatFromBag, isOpen, FOOD } from '../shared/town.js';
import {
  FESTIVALS, festivalFor, isFestivalDay, isContestDone, isDanceDone,
  enterRegatta, enterHarvestFair, enterLanternFeast, askToDance,
} from '../shared/festival.js';
import { PEOPLE, whereIs } from '../shared/schedules.js';
import { LOVE_INTERESTS, dayIndex, heartsOf, giveGift } from '../shared/hearts.js';
import { validateSave } from '../server/farms.js';
import { buildPrompt } from '../server/talk.js';

test('fishing: rod at store, seasonal fish rolls, energy cost, and catching or missing', () => {
  const s = newSave();
  s.minutes = 10 * 60;
  s.coins = 300;
  assert.equal(buyAtStore(s, 'rod').ok, false);
  s.coins = 600;
  assert.equal(buyAtStore(s, 'rod').ok, true);
  assert.equal(s.rod, true);
  assert.equal(s.coins, 100);
  // Second rod refused
  s.coins = 600;
  assert.equal(buyAtStore(s, 'rod').ok, false);

  // Every season and spot produces a real seasonal fish
  for (let season = 0; season < 4; season++) {
    for (const spot of ['pond', 'river', 'dock']) {
      for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
        const f = rollCatch({ season, weather: 'sunny' }, spot, () => r);
        assert.ok(FISH[f], `${f} exists`);
        assert.ok(FISH[f].seasons.includes(season), `${f} swims in ${SEASONS[season]}`);
        assert.ok(FISH[f].spots.includes(spot), `${f} bites at ${spot}`);
      }
    }
  }

  // Missing a bite still costs energy and catches nothing
  const beforeEnergy = s.energy;
  const miss = finishCast(s, 'pond', false, () => 0.2);
  assert.equal(miss.ok, true);
  assert.equal(miss.caught, null);
  assert.equal(s.energy, beforeEnergy - FISH_ENERGY);

  // Reeling in time adds a valid seasonal fish to the bag
  const hit = finishCast(s, 'dock', true, () => 0.8);
  assert.equal(hit.ok, true);
  assert.ok(hit.caught && FISH[hit.caught]);
  assert.equal(s.inventory[hit.caught], 1);

  // Tired farmer cannot cast
  s.energy = FISH_ENERGY - 1;
  assert.equal(finishCast(s, 'river', true).ok, false);
});

test('cooking: all 10 recipes exist as food items, require house2, consume ingredients and any_fish', () => {
  assert.equal(RECIPE_KEYS.length, 10);
  for (const id of RECIPE_KEYS) {
    assert.ok(ITEMS[id], `${id} in ITEMS`);
    assert.equal(ITEMS[id].food, id);
    assert.ok(ITEMS[id].sell > 0);
    assert.ok(FOOD[id], `${id} in FOOD`);
    assert.equal(FOOD[id].energy, RECIPES[id].energy);
  }

  const s = newSave();
  s.inventory.turnip = 1;
  s.inventory.milk = 1;
  // Cannot cook without farmhouse extension
  assert.equal(canCook(s, 'turnip_soup'), false);
  assert.equal(cookRecipe(s, 'turnip_soup').ok, false);

  // Extend farmhouse at Smithy
  s.minutes = 10 * 60;
  s.coins = FARM_BUILDINGS.house2.price;
  assert.equal(buyBuilding(s, 'house2').ok, true);
  assert.equal(s.buildings.house2, true);

  // Cook turnip soup
  assert.equal(canCook(s, 'turnip_soup'), true);
  assert.equal(cookRecipe(s, 'turnip_soup').ok, true);
  assert.equal(s.inventory.turnip, undefined);
  assert.equal(s.inventory.milk, undefined);
  assert.equal(s.inventory.turnip_soup, 1);

  // Cook grilled fish using any_fish
  s.inventory.trout = 1;
  assert.equal(canCook(s, 'grilled_fish'), true);
  assert.equal(cookRecipe(s, 'grilled_fish').ok, true);
  assert.equal(s.inventory.trout, undefined);
  assert.equal(s.inventory.grilled_fish, 1);

  // Eat cooked dish from bag
  s.energy = 20;
  const ate = eatFromBag(s, 'grilled_fish');
  assert.equal(ate.ok, true);
  assert.equal(s.energy, 20 + RECIPES.grilled_fish.energy);
  assert.equal(s.inventory.grilled_fish, undefined);

  // Gift cooked dish to a villager who loves it
  s.inventory.turnip_soup = 1;
  const g = giveGift(s, 'ines', 'turnip_soup');
  assert.equal(g.ok, true);
  assert.equal(g.taste, 'loved');
});

test('family lifecycle: silver band, proposal, wedding ceremony, spouse schedule & morning help, baby & cradle', () => {
  const s = newSave();
  s.minutes = 10 * 60;
  s.coins = 10000;

  // Ring requires going steady
  assert.equal(buyRing(s).ok, false);
  s.steady = 'rosie';
  s.hearts = { rosie: 950 };
  assert.equal(buyRing(s).ok, true);
  assert.equal(s.inventory.ring, 1);
  assert.equal(s.coins, 10000 - RING_PRICE);
  // Cannot buy a second ring while holding one
  assert.equal(buyRing(s).ok, false);

  // Proposing checks 10 hearts and house2
  assert.equal(canPropose(s, 'rosie').ok, false);
  s.hearts.rosie = MARRY_HEARTS * 100;
  assert.equal(canPropose(s, 'rosie').ok, false); // still needs house2
  s.buildings = { house2: true };
  assert.equal(canPropose(s, 'rosie').ok, true);

  // Propose sets wedding 3 days ahead and spends ring
  const startDay = dayIndex(s);
  const prop = propose(s, 'rosie');
  assert.equal(prop.ok, true);
  assert.equal(s.inventory.ring, undefined);
  assert.equal(s.engaged, 'rosie');
  assert.equal(s.weddingDay, startDay + ENGAGEMENT_DAYS);

  // Every love interest has a custom wedding vow and script
  for (const who of LOVE_INTERESTS) {
    assert.ok(VOWS[who], `vow for ${who}`);
    const script = weddingScript(who);
    assert.ok(script.length >= 4);
  }

  // Sleeping 3 nights queues weddingPending on the morning of weddingDay
  for (let i = 0; i < ENGAGEMENT_DAYS - 1; i++) {
    advanceNight(s);
    assert.equal(s.weddingPending, undefined);
  }
  const weddingSummary = advanceNight(s);
  assert.equal(s.weddingPending, true);
  assert.ok(weddingSummary.lines.some((n) => n.toLowerCase().includes('wedding')));

  // Complete wedding ceremony
  const wed = completeWedding(s);
  assert.equal(wed.ok, true);
  assert.equal(s.spouse, 'rosie');
  assert.equal(s.engaged, undefined);
  assert.equal(s.weddingPending, undefined);
  assert.equal(s.marriedDay, dayIndex(s));

  // Married spouse schedule: indoors before 8am and from 7pm+, farm help 5pm-7pm, normal daytime schedule
  assert.equal(whereIs('rosie', 7 * 60, s.day, s.season, s.year, s.steady, 'sunny', s.spouse).scene, 'house');
  assert.equal(whereIs('rosie', 20 * 60, s.day, s.season, s.year, s.steady, 'sunny', s.spouse).scene, 'house');
  assert.equal(whereIs('rosie', 17 * 60 + 30, s.day, s.season, s.year, s.steady, 'sunny', s.spouse).scene, 'farm');
  assert.equal(whereIs('rosie', 10 * 60, 5, 0, 1, s.steady, 'sunny', s.spouse).scene, 'town');

  // Spouse morning help covers watering, feeding, or warm meal deterministically across days
  const helpNotes = [];
  for (let offset = 0; offset < 3; offset++) {
    const t = newSave();
    t.spouse = 'rosie';
    t.buildings = { house2: true };
    t.day = 1 + offset;
    t.tiles['9,8'] = { tilled: true, crop: 'turnip', age: 1, watered: false };
    t.animals = [{ id: 'a1', kind: 'hen', name: 'Cluck', age: 5, fed: -1, petted: -1, hearts: 50 }];
    helpNotes.push(...spouseMorningHelp(t, 'Rosie'));
  }
  assert.equal(helpNotes.length, 3);

  // Baby arrival triggers after BABY_AFTER_DAYS married nights with house2
  for (let i = 0; i < BABY_AFTER_DAYS - 1; i++) {
    advanceNight(s);
    assert.equal(s.babyPending, undefined);
  }
  const babySummary = advanceNight(s);
  assert.equal(s.babyPending, true);
  assert.ok(babySummary.lines.some((n) => n.toLowerCase().includes('baby')));

  // Naming validation and welcoming the baby
  assert.equal(welcomeBaby(s, '').ok, false);
  assert.equal(welcomeBaby(s, 'Rosie').ok, false); // taken villager name
  const welcomed = welcomeBaby(s, 'Willow');
  assert.equal(welcomed.ok, true);
  assert.equal(s.child.name, 'Willow');
  assert.equal(s.babyPending, undefined);

  // Cuddling the baby works once a day and warms spouse's heart
  s.hearts.rosie = 900;
  const c1 = cuddleChild(s);
  assert.equal(c1.ok, true);
  assert.equal(s.hearts.rosie, 915);
  const c2 = cuddleChild(s);
  assert.equal(c2.ok, false);
});

test('seasonal festivals: Day 14 in all 4 seasons has fair weather, closed shops, full attendance, and unique contests', () => {
  assert.equal(FESTIVALS.length, 4);
  for (let season = 0; season < 4; season++) {
    // Weather on Day 14 is always fair (sunny or winter snow, never rain/storm)
    for (let year = 1; year <= 5; year++) {
      const w = rollWeather({ year, season, day: 14 });
      assert.equal(w, season === 3 ? 'snow' : 'sunny');
    }
    // Shops closed 10am-4pm on Day 14 of every season
    assert.equal(isOpen('store', 11 * 60, 14, season), false);
    assert.equal(isOpen('cafe', 11 * 60, 14, season), false);
    assert.equal(isOpen('smithy', 11 * 60, 14, season), false);
    // All 24 people gather in Hollow Square
    const shortName = festivalFor(season).name.replace(/^The /, '');
    for (const who of PEOPLE) {
      const loc = whereIs(who, 12 * 60, 14, season, 1, '', 'sunny', '');
      assert.equal(loc.scene, 'town');
      assert.ok(loc.doing.includes(shortName));
    }
  }

  // Summer 14: River Regatta (Summer sunfish beats Captain Gull in Year 1)
  const summer = newSave();
  summer.season = 1; summer.day = 14; summer.minutes = 11 * 60;
  summer.inventory.sunfish = 1;
  assert.equal(isFestivalDay(summer), true);
  const reg = enterRegatta(summer, 'sunfish');
  assert.equal(reg.ok, true);
  assert.equal(reg.place, 0);
  assert.equal(reg.prize, 500);
  assert.equal(summer.inventory.gold_lure, 1);
  assert.equal(isContestDone(summer), true);
  assert.equal(enterRegatta(summer, 'sunfish').ok, false);

  // Autumn 14: Harvest Fair
  const autumn = newSave();
  autumn.season = 2; autumn.day = 14; autumn.minutes = 11 * 60;
  autumn.inventory.pumpkin_pie = 1;
  autumn.inventory.pumpkin = 1;
  autumn.inventory.milk = 1;
  const fair = enterHarvestFair(autumn, ['pumpkin_pie', 'pumpkin', 'milk']);
  assert.equal(fair.ok, true);
  assert.equal(fair.place, 0);
  assert.equal(fair.prize, 600);
  assert.equal(autumn.inventory.harvest_ribbon, 1);
  assert.equal(isContestDone(autumn), true);

  // Winter 14: Lantern Eve Community Feast
  const winter = newSave();
  winter.season = 3; winter.day = 14; winter.minutes = 11 * 60;
  winter.inventory.winter_stew = 1;
  const feast = enterLanternFeast(winter, 'winter_stew');
  assert.equal(feast.ok, true);
  assert.equal(feast.boost, 60);
  assert.equal(winter.inventory.lantern_charm, 1);
  assert.equal(winter.hearts.rosie, 60);
  assert.equal(winter.hearts.mayor, 60);

  // Dance at 3pm: spouse always says yes even at low hearts, seasonal key tracks separately
  winter.minutes = 15 * 60;
  winter.spouse = 'hana';
  const dance = askToDance(winter, 'hana');
  assert.equal(dance.ok, true);
  assert.equal(dance.yes, true);
  assert.equal(isDanceDone(winter), true);
});

test('server validation & talk prompts handle Milestone 5 family, fish, recipes, and seasonal festivals', () => {
  const s = newSave();
  s.rod = true;
  s.buildings = { house2: true };
  s.spouse = 'mira';
  s.steady = 'mira';
  s.marriedDay = 40;
  s.child = { name: 'Clover', born: 54, cuddled: 54 };
  s.inventory.pike = 2;
  s.inventory.winter_stew = 1;
  s.inventory.lantern_charm = 1;
  s.festivalsDone = ['1-contest', '1-1-contest', '1-3-dance'];

  const clean = validateSave(s);
  assert.equal(clean.rod, true);
  assert.equal(clean.buildings.house2, true);
  assert.equal(clean.spouse, 'mira');
  assert.equal(clean.marriedDay, 40);
  assert.deepEqual(clean.child, { name: 'Clover', born: 54, cuddled: 54 });
  assert.equal(clean.inventory.pike, 2);
  assert.equal(clean.inventory.winter_stew, 1);
  assert.equal(clean.inventory.lantern_charm, 1);
  assert.deepEqual(clean.festivalsDone, ['1-contest', '1-1-contest', '1-3-dance']);

  // Junk family values are safely stripped
  const dirty = {
    ...newSave(),
    spouse: 'mayor', // not a love interest
    engaged: 'nobody',
    child: { name: 'Rosie', born: 10, cuddled: 10 }, // taken villager name
    festivalsDone: ['1-9-contest', 'bad-key'],
  };
  const sanitized = validateSave(dirty);
  assert.equal(sanitized.spouse, undefined);
  assert.equal(sanitized.engaged, undefined);
  assert.equal(sanitized.child, undefined);
  assert.equal(sanitized.festivalsDone, undefined);

  // Talk prompt includes spouse, baby name, farmhouse location, and seasonal festivals
  const spousePrompt = buildPrompt('mira', 'Good morning!', [], {
    time: '7:00am', season: 'Spring', day: 5, year: 2, minutes: 7 * 60,
    hearts: 10, steady: true, spouse: true, childName: 'Clover', weather: 'sunny',
  });
  assert.match(spousePrompt.system, /married/i);
  assert.match(spousePrompt.system, /Clover/);
  assert.match(spousePrompt.system, /farmhouse/i);

  const winterFestPrompt = buildPrompt('gull', '', [], {
    time: '12:00pm', season: 'Winter', day: 14, year: 1, minutes: 12 * 60,
    hearts: 3, weather: 'snow',
  });
  assert.match(winterFestPrompt.system, /Lantern Eve/i);

  // Proposal prompt tells the AI they just said yes, rather than calling the ring a neutral gift
  const propPrompt = buildPrompt('rosie', '', [], {
    time: '11:00am', season: 'Spring', day: 5, year: 1, minutes: 11 * 60,
    hearts: 10, steady: true, engaged: true, gift: 'ring', weather: 'sunny',
  });
  assert.match(propPrompt.user, /proposed marriage/i);
  assert.doesNotMatch(propPrompt.user, /nothing special/i);

  // Ring cannot be wasted as a normal gift, nor bought a second time while engaged
  const eng = newSave();
  eng.minutes = 10 * 60;
  eng.coins = 5000;
  eng.steady = 'rosie';
  eng.engaged = 'rosie';
  eng.inventory.ring = 1;
  assert.equal(giveGift(eng, 'rosie', 'ring').ok, false);
  assert.equal(eng.inventory.ring, 1);
  assert.equal(buyRing(eng).ok, false);
});

// The HTML layer over the canvas: the toolbar, the HUD chips and every panel.
// It reads and writes the one game state in state.ts and never runs game
// rules of its own beyond buying seeds and moving produce into the box.
import { G, farmId, useFarmId, saveGame, blockSaves, markStep, guideActive, setFarmPassword, unlockFarm, logIn, logOut } from './state';
import { ITEMS, CROPS, SEASONS, DAYS_PER_SEASON, TIRED_BELOW, GUIDE_STEP_IDS, FARMER_LOOKS, FLOWER_STALL, nameIsKind, nameIsTaken, ANIMALS, FARM_BUILDINGS, buyAnimal, buyBuilding, feedAnimal, petAnimal } from '../shared/rules.js';
import { BUILDING, STORE_GOODS, FOOD, TAKEAWAY, SHOP_GIFTS, isOpen, hoursText, buyAtStore, buyRing, buyHay, buyFlower, eat, hadToday, buyToCarry, eatFromBag } from '../shared/town.js';
import { heartsOf, dayIndex, birthdayText, TASTES, LOVE_INTERESTS } from '../shared/hearts.js';
import { festivalFor, festivalOn, isFestivalDay, isContestDone, isDanceDone, enterContest, enterRegatta, enterHarvestFair, enterLanternFeast, askToDance, FLOWER_POINTS, FESTIVAL } from '../shared/festival.js';
import { FISH, FISH_ENERGY, FISH_KEYS, finishCast } from '../shared/fishing.js';
import { RECIPES, canCook, cookRecipe } from '../shared/cooking.js';
import { weddingScript, completeWedding, welcomeBaby } from '../shared/family.js';
import { soundOn, setSound, play } from './sound';
import { NAMES } from './walker';
import { drawToolIcon } from './world';

/** Names June suggests for new arrivals. */
const ANIMAL_NAMES = ['Dot', 'Pickle', 'Clover', 'Nutmeg', 'Peaches', 'Bluebell', 'Hazel', 'Pudding', 'Maple', 'Biscuit'];

const $ = (id: string) => document.getElementById(id)!;
const PANELS = ['bagPanel', 'placePanel', 'shipPanel', 'seedPop', 'sleepPanel', 'summaryPanel', 'settingsPanel', 'letterPanel', 'setupPanel', 'unlockPanel', 'stallPanel', 'infoPanel', 'loginPanel', 'giftPanel', 'friendsPanel', 'animalPanel', 'festivalPanel', 'cookPanel', 'fishPanel', 'weddingPanel', 'babyPanel'];

/** The first steps guide: the card words and the hint line for each step. */
const GUIDE_WORDS: Record<string, { label: string; hint: string }> = {
  buy: { label: 'Buy a seed at the General Store in town', hint: 'First steps: follow the path east into town and tap the General Store.' },
  hoe: { label: 'Hoe a patch of grass inside the fence', hint: 'First steps: pick the Hoe below and tap grass inside the fence.' },
  plant: { label: 'Plant a seed on the tilled soil', hint: 'First steps: pick Seeds below and tap a patch of tilled soil.' },
  water: { label: 'Water it (the pond fills your can)', hint: 'First steps: pick the Can and tap your planted seed. The pond refills it.' },
  sleep: { label: 'Sleep in the farmhouse bed', hint: 'First steps: walk into the farmhouse and tap the bed to sleep.' },
  harvest: { label: 'Pick a ripe crop with your hand', hint: 'First steps: a ripe crop looks big and full. Pick it with the Hand.' },
  ship: { label: 'Ship it in the box by the house', hint: 'First steps: tap the wooden box by the farmhouse and ship your crop.' },
};

let guideSignature: string | null = null;
let guideWasActive = false;
/** Draw the first steps card and point the hint line at the current step. */
export function refreshGuide() {
  const g = G.save.guide;
  const card = $('stepsCard');
  if (!g || !guideActive() || !G.save.profile) {
    card.classList.remove('on');
    if (guideWasActive && g && !g.off) {
      toast('That is the whole loop. The farm is yours now.');
      $('hint').style.opacity = '0';
    }
    guideWasActive = false;
    guideSignature = null;
    return;
  }
  guideWasActive = true;
  const signature = g.done.join(',');
  if (signature !== guideSignature) {
    guideSignature = signature;
    const list = $('stepsList');
    list.innerHTML = '';
    let currentSet = false;
    for (const id of GUIDE_STEP_IDS) {
      const row = document.createElement('div');
      const done = g.done.includes(id);
      row.className = `step${done ? ' done' : !currentSet ? ' now' : ''}`;
      if (!done && !currentSet) currentSet = true;
      row.textContent = `${done ? '✓ ' : ''}${GUIDE_WORDS[id].label}`;
      list.appendChild(row);
    }
  }
  card.classList.add('on');
  const next = GUIDE_STEP_IDS.find((id) => !g.done.includes(id))!;
  const hint = $('hint');
  hint.textContent = GUIDE_WORDS[next].hint;
  hint.style.opacity = '1';
}

/** Hazel's letter, addressed to whoever farms here now. */
export function openLetter() {
  $('letterGreeting').textContent = `Dear ${G.save.profile?.name || 'Rosa'},`;
  openPanel('letterPanel');
}

/** Hazel's letter greets any farmer who has not read it yet. */
export function maybeShowLetter() {
  const g = G.save.guide;
  if (g && !g.seen && !g.off) openLetter();
}

let setupLook = FARMER_LOOKS[0];
function pickLook(key: string) {
  const look = FARMER_LOOKS.find((l) => l.key === key) || FARMER_LOOKS[0];
  setupLook = look;
  for (const l of FARMER_LOOKS) $(`pick-${l.key}`).classList.toggle('sel', l.key === look.key);
  const name = $('setupName') as HTMLInputElement;
  if (!name.value || FARMER_LOOKS.some((l) => l.name === name.value)) name.value = look.name;
}

let setupAcc = 'none';
function pickAcc(acc: string) {
  setupAcc = acc;
  for (const a of ['backpack', 'purse', 'none']) $(`pick-acc-${a}`).classList.toggle('sel', a === acc);
}

/** The first panels a player meets, in order: a locked farm asks for its
 * password, a farm with no farmer yet asks who is moving in, and only then
 * does Hazel's letter get its moment. */
export function postLoadPanels() {
  if (G.locked) { openPanel('unlockPanel'); return; }
  if (!G.save.profile) { pickLook('rosie'); openPanel('setupPanel'); return; }
  maybeShowLetter();
}

/** Marigold's flower stall: bought flowers are for giving, and every
 * purchase runs through the shared stall rule. */
export function openStall() {
  $('stallCoins').textContent = `You have ${G.save.coins} coins.`;
  const list = $('stallList');
  list.innerHTML = '';
  for (const { item, price } of FLOWER_STALL) {
    const def = ITEMS[item];
    const owned = G.save.inventory[item] ?? 0;
    const row = document.createElement('div');
    row.className = 'row';
    const label = document.createElement('span');
    label.className = 'grow';
    label.textContent = def.name;
    if (owned) {
      const own = document.createElement('span');
      own.className = 'own';
      own.textContent = ` (${owned} in your bag)`;
      label.appendChild(own);
    }
    row.appendChild(label);
    const btn = document.createElement('button');
    btn.className = 'pbtn soft';
    btn.textContent = `Buy ${price}`;
    btn.disabled = G.save.coins < price;
    btn.addEventListener('click', () => {
      const r = buyFlower(G.save, item);
      toast(r.msg);
      if (r.ok) { play('coin'); void saveGame(); refreshHud(); }
      openStall();
    });
    row.appendChild(btn);
    list.appendChild(row);
  }
  openPanel('stallPanel');
}

let fishTimers: number[] = [];
function clearFishTimers() {
  for (const t of fishTimers) window.clearTimeout(t);
  fishTimers = [];
}

export function closePanels() {
  clearFishTimers();
  for (const id of PANELS) $(id).classList.remove('open');
}

export function anyPanelOpen(): boolean {
  return PANELS.some((id) => $(id).classList.contains('open')) || $('talk').classList.contains('open');
}

function openPanel(id: string) {
  closePanels();
  $(id).classList.add('open');
}

/** A pop up card for things worth reading: signs, the noticeboard, where a road goes. */
export function info(title: string, text: string) {
  $('infoTitle').textContent = title;
  $('infoText').textContent = text;
  openPanel('infoPanel');
}

let toastTimer = 0;
export function toast(msg: string) {
  const el = $('toast');
  el.textContent = msg;
  // Above the talk box when it is open, so neither hides the other.
  // Above an open panel too, sitting just over its top edge.
  const panel = document.querySelector('.panel.open') as HTMLElement | null;
  el.style.bottom = panel ? `${window.innerHeight - panel.getBoundingClientRect().top + 8}px`
    : $('talk').classList.contains('open') ? '230px' : '';
  el.style.opacity = '1';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { el.style.opacity = '0'; }, 2300);
}

/** The chips and bars at the top, plus the toolbar badges and highlights. */
export function refreshHud() {
  const s = G.save;
  $('coins').textContent = `${s.coins} coins`;
  const fill = $('energyFill');
  fill.style.width = `${Math.max(0, Math.min(100, s.energy))}%`;
  fill.classList.toggle('low', s.energy < TIRED_BELOW);
  $('tired').style.opacity = s.energy < TIRED_BELOW ? '1' : '0';
  $('canN').textContent = String(s.can);
  const seed = ITEMS[G.selectedSeed];
  $('seedName').textContent = G.selectedSeed === 'fertiliser' ? 'Fertiliser' : seed ? seed.name.replace(' seeds', '') : 'Seeds';
  $('seedN').textContent = String(s.inventory[G.selectedSeed] ?? 0);
  document.querySelectorAll('.tool').forEach((b) => {
    b.classList.toggle('sel', (b as HTMLElement).dataset.tool === G.selectedTool);
  });
  refreshGuide();
}

function ownedSeeds(): string[] {
  return Object.keys(G.save.inventory).filter((k) => (k.startsWith('seed_') || k === 'fertiliser') && G.save.inventory[k] > 0);
}

export function selectTool(tool: typeof G.selectedTool) {
  if (tool === 'seeds') {
    if (G.selectedTool === 'seeds') { openSeedPop(); return; }
    if (!ownedSeeds().length) toast('No seeds in the bag. The General Store in town sells them.');
    else if (!ownedSeeds().includes(G.selectedSeed)) G.selectedSeed = ownedSeeds()[0];
  }
  G.selectedTool = tool;
  refreshHud();
}

function itemRow(name: string, sub: string, buttons: { label: string; soft?: boolean; disabled?: boolean; fn: () => void }[]): HTMLElement {
  const row = document.createElement('div');
  row.className = 'row';
  const grow = document.createElement('div');
  grow.className = 'grow';
  grow.appendChild(document.createTextNode(name));
  if (sub) {
    const subEl = document.createElement('div');
    subEl.className = 'sub';
    subEl.textContent = sub;
    grow.appendChild(subEl);
  }
  row.appendChild(grow);
  for (const b of buttons) {
    const btn = document.createElement('button');
    btn.className = `pbtn${b.soft ? ' soft' : ''}`;
    btn.textContent = b.label;
    btn.disabled = !!b.disabled;
    btn.addEventListener('click', b.fn);
    row.appendChild(btn);
  }
  return row;
}

function emptyLine(text: string): HTMLElement {
  const el = document.createElement('p');
  el.className = 'note';
  el.textContent = text;
  return el;
}

export function openBag() {
  const list = $('bagList');
  list.innerHTML = '';
  $('bagCoins').textContent = String(G.save.coins);
  const entries = Object.entries(G.save.inventory).filter(([, n]) => n > 0);
  if (!entries.length) list.appendChild(emptyLine('Nothing in here yet. The field is waiting.'));
  for (const [item, n] of entries) {
    const def = ITEMS[item];
    if (!def) continue;
    if (def.food) {
      const f = FOOD[def.food];
      const sellNote = def.sell ? ` Sells for ${def.sell} coins.` : '';
      list.appendChild(itemRow(`${def.name} × ${n}`, `Energy up ${f.energy}${f.daily ? ', once a day' : ''}.${sellNote} Or give it to someone.`, [{
        label: 'Eat', soft: true, fn: () => { const r = eatFromBag(G.save, item); toast(r.msg); if (r.ok) { refreshHud(); void saveGame(); } openBag(); },
      }]));
      continue;
    }
    const sub = item === 'ring' ? 'Offer to your steady partner at 10 hearts to propose'
      : item === 'hay' ? 'Feed to your hens and cows on the farm'
      : UNGIFTABLE.has(item) ? 'A festival keepsake'
      : def.sell ? `Sells for ${def.sell} coins in the shipping box`
      : item === 'fertiliser' ? 'Spread it on tilled soil with the Seeds button'
      : def.gift ? 'A keepsake or gift'
      : def.crop ? 'Plant from the toolbar'
      : 'In your bag';
    list.appendChild(itemRow(`${def.name} × ${n}`, sub, []));
  }
  openPanel('bagPanel');
}

const PLACE_ABOUT: Record<string, string> = {
  store: 'Seeds, fertiliser and everything in between, kept by the twins.',
  cafe: "Mrs. Tibbs's café. A meal here puts the spring back in your step.",
  bakery: "Benji's bakery. The smell reaches the fountain.",
  library: 'Shelves to the ceiling and a ladder on wheels.',
  mayor: 'Brass plate on the door: B. PUDDLE, MAYOR. Knock loudly.',
  clinic: 'Doctor Ines keeps the valley well.',
  smithy: 'The forge glows behind the door. Old Fennick builds from the yard too.',
  weaving: 'Every thread in the window was spun in the valley.',
  teahouse: 'The pot is always warm.',
  pottery: 'Jugs and bowls on every shelf, all made from river clay.',
  cottage_rose: 'A cottage with roses round the door. Rosie, Marigold, Clementine and Wren live here.',
  cottage_gull: 'A blue cottage by the river. Captain Gull, Theo, Ollie and Lottie live here.',
  ranch_house: "June's ranch house. Muddy boots by the door and a dog asleep on the step. Jed lives here too.",
  barn: 'Hay to the rafters, a horse called Biscuit, and Jed somewhere with a pitchfork.',
  honey_shed: "Hugo's honey shed. Jars in rows, glowing in the light. He sells honey on toast at the door.",
};

/** A building's door: its shop when open, or a sign saying when it opens.
 *  Interiors come later; for now the people who work there stand out front. */
export function openPlace(id: string) {
  const b = BUILDING[id];
  const s = G.save;
  $('placeTitle').textContent = b.name;
  const open = isOpen(id, s.minutes, s.day, s.season);
  const keepers = b.keepers.map((k) => NAMES[k] ?? k);
  const who = keepers.length ? ` ${keepers.join(' and ')} ${keepers.length > 1 ? 'work' : 'works'} here; tap them to chat.` : '';
  $('placeAbout').textContent = `${PLACE_ABOUT[id] ?? ''}${who}`;
  $('placeHours').textContent = b.home ? 'A home. Nobody answers the door to strangers just yet.' : `${open ? 'Open now. ' : 'Closed. '}${hoursText(id)}`;
  $('placeHours').classList.toggle('closed', !open);
  $('placeCoins').textContent = `You have ${s.coins} coins. Energy ${Math.floor(s.energy)}.`;
  const list = $('placeList');
  list.innerHTML = '';
  const after = (r: { ok: boolean; msg: string }) => {
    toast(r.msg);
    if (r.ok) play('coin');
    if (r.ok) { refreshHud(); void saveGame(); }
    openPlace(id);
  };
  // Fennick builds on the farm and forges a silver band when you are going steady; June sells young animals and hay.
  if (open && id === 'smithy') {
    for (const [bid, fb] of Object.entries(FARM_BUILDINGS)) {
      const have = !!s.buildings?.[bid];
      list.appendChild(itemRow(`${fb.name}${have ? ' (built)' : ''}`, `${fb.price} coins. ${fb.about}`,
        [{ label: 'Build', soft: true, disabled: have || s.coins < fb.price, fn: () => after(buyBuilding(G.save, bid)) }]));
    }
    if (s.steady && !s.spouse && !s.engaged) {
      const haveRing = (s.inventory.ring ?? 0) > 0;
      const price = ITEMS.ring.buy ?? 1000;
      list.appendChild(itemRow(`Silver band${haveRing ? ' (in bag)' : ''}`, `${price} coins. Hand-forged for proposing at 10 hearts once your farmhouse is extended.`,
        [{ label: 'Buy', soft: true, disabled: haveRing || s.coins < price, fn: () => after(buyRing(G.save)) }]));
    }
  }
  if (open && id === 'ranch_house') {
    for (const [kind, a] of Object.entries(ANIMALS)) {
      const n = (s.animals ?? []).filter((x) => x.kind === kind).length;
      list.appendChild(itemRow(`A ${a.young}`, `${a.price} coins. Grows into a ${kind} in ${a.grows} days. Needs a ${a.home} (you have ${n} of ${a.room}).`,
        [{ label: 'Buy', soft: true, disabled: s.coins < a.price || !s.buildings?.[a.home] || n >= a.room, fn: () => after(buyAnimal(G.save, kind, ANIMAL_NAMES[(n + (kind === 'cow' ? 5 : 0)) % ANIMAL_NAMES.length])) }]));
    }
    list.appendChild(itemRow('Hay', `${ITEMS.hay.buy} coins a bale. Feeds one animal for a day (free grazing in Summer). You have ${s.inventory.hay ?? 0}.`,
      [{ label: 'Buy', soft: true, disabled: s.coins < (ITEMS.hay.buy ?? 0), fn: () => after(buyHay(G.save)) }]));
  }
  // Take away food, and the little gifts some shops keep.
  if (open) {
    for (const [item, t] of Object.entries(TAKEAWAY)) {
      if (t.place !== id) continue;
      list.appendChild(itemRow(`${ITEMS[item].name} to take away`, `${t.price} coins. Eat it later from your bag, or give it as a gift.`,
        [{ label: 'Buy', soft: true, disabled: s.coins < t.price, fn: () => after(buyToCarry(G.save, item)) }]));
    }
    const g = SHOP_GIFTS[id];
    if (g) list.appendChild(itemRow(ITEMS[g].name, `${ITEMS[g].buy} coins. A little something to give. You have ${s.inventory[g] ?? 0}.`,
      [{ label: 'Buy', soft: true, disabled: s.coins < (ITEMS[g].buy ?? 0), fn: () => after(buyToCarry(G.save, g)) }]));
  }
  if (open && id === 'store') {
    const nightsLeft = DAYS_PER_SEASON - s.day;
    const nextSeason = (s.season + 1) % SEASONS.length;
    for (const crop of Object.values(CROPS).filter((c) => c.seasons.includes(s.season))) {
      const owned = s.inventory[crop.seed] ?? 0;
      const multi = crop.seasons.length > 1 ? ` Grows in ${crop.seasons.map((x) => SEASONS[x]).join(' & ')}.` : '';
      const late = !crop.seasons.includes(nextSeason) && crop.days > nightsLeft
        ? (crop.days === nightsLeft + 1 ? ' Needs fertiliser to finish this season.' : ' Too late to ripen this season.')
        : '';
      list.appendChild(itemRow(`${crop.name} seeds`,
        `${crop.seedCost} coins. Ripe in ${crop.days} watered nights${crop.regrow ? `, then again every ${crop.regrow}` : ''}.${multi}${late} You have ${owned}.`,
        [{ label: 'Buy', soft: true, disabled: s.coins < crop.seedCost, fn: () => {
          const r = buyAtStore(G.save, crop.seed);
          if (r.ok) { markStep('buy'); if (!ownedSeeds().includes(G.selectedSeed)) G.selectedSeed = crop.seed; }
          after(r);
        } }]));
    }
    for (const g of STORE_GOODS) {
      const ownedOne = (g.id === 'big_can' && !!s.bigCan) || (g.id === 'rod' && !!s.rod);
      const have = (g.id === 'big_can' || g.id === 'rod') ? (ownedOne ? 'You have it.' : '') : `You have ${s.inventory[g.id] ?? 0}.`;
      list.appendChild(itemRow(g.name, `${g.price} coins. ${g.about} ${have}`,
        [{ label: 'Buy', soft: true, disabled: s.coins < g.price || ownedOne, fn: () => after(buyAtStore(G.save, g.id)) }]));
    }
  }
  if (open) {
    for (const [key, f] of Object.entries(FOOD)) {
      if (f.place !== id) continue;
      const had = f.daily && hadToday(s, key);
      list.appendChild(itemRow(f.name, `${f.price} coins. Energy up ${f.energy}.${f.daily ? had ? ' Had today.' : ' Once a day.' : ''}`,
        [{ label: 'Eat', soft: true, disabled: had || s.coins < f.price, fn: () => after(eat(G.save, key)) }]));
    }
  }
  openPanel('placePanel');
}

const UNGIFTABLE = new Set(['blue_ribbon', 'gold_lure', 'harvest_ribbon', 'lantern_charm', 'hay']);

/** Pick something from the bag to give. Trophies and animal feed stay safe in the bag. */
export function openGiftPicker(name: string, onPick: (item: string) => void) {
  $('giftTitle').textContent = `A gift for ${name}`;
  const list = $('giftList');
  list.innerHTML = '';
  const entries = Object.entries(G.save.inventory).filter(([k, n]) => n > 0 && ITEMS[k] && !UNGIFTABLE.has(k));
  if (!entries.length) list.appendChild(emptyLine('Your bag is empty. Flowers, crops, food and little things from the shops all make gifts.'));
  for (const [item, n] of entries) {
    list.appendChild(itemRow(`${ITEMS[item].name} × ${n}`, '', [{ label: 'Give', soft: true, fn: () => { closePanels(); onPick(item); } }]));
  }
  openPanel('giftPanel');
}

/** Everyone you have met, with their hearts and birthdays, family and love interests first. */
export function openFriends() {
  const list = $('friendsList');
  list.innerHTML = '';
  if (G.save.child) {
    const age = Math.max(0, dayIndex(G.save) - G.save.child.born);
    list.appendChild(itemRow(`${G.save.child.name} (your baby)`, `In the farmhouse nursery · ${age} ${age === 1 ? 'day' : 'days'} old`, []));
  }
  const met = Object.keys(TASTES).filter((k) => (G.save.hearts?.[k] ?? 0) > 0 || G.save.chatMemory?.[k] || G.save.spouse === k || G.save.engaged === k);
  met.sort((a, b) => (G.save.spouse === b ? 2 : LOVE_INTERESTS.includes(b) ? 1 : 0) - (G.save.spouse === a ? 2 : LOVE_INTERESTS.includes(a) ? 1 : 0) || heartsOf(G.save, b) - heartsOf(G.save, a));
  if (!met.length && !G.save.child) list.appendChild(emptyLine('Nobody yet. Tap anyone in town to say hello.'));
  for (const k of met) {
    const h = heartsOf(G.save, k);
    const tag = G.save.spouse === k ? ' (married)' : G.save.engaged === k ? ' (engaged)' : G.save.steady === k ? ' (going steady)' : '';
    const bday = birthdayText(k);
    list.appendChild(itemRow(`${NAMES[k] ?? k}${tag}`, `${'♥'.repeat(h)}${'♡'.repeat(10 - h)}${bday ? `  ·  Birthday: ${bday}` : ''}`, []));
  }
  openPanel('friendsPanel');
}

/** An animal on the farm: how happy they are, and feed or pet. */
export function openAnimal(id: string) {
  const a = (G.save.animals ?? []).find((x) => x.id === id);
  if (!a) return;
  const def = ANIMALS[a.kind];
  const grown = a.age >= def.grows;
  const today = dayIndex(G.save);
  const summer = G.save.season === 1;
  const fedToday = summer || a.fed === today;
  const pettedToday = a.petted === today;
  $('animalTitle').textContent = `${a.name} the ${grown ? a.kind : def.young}`;
  const mood = a.happy >= 80 ? 'Over the moon.' : a.happy >= 50 ? 'Content.' : a.happy >= 30 ? 'A bit grumpy.' : 'Unhappy. Feed and pet them every day.';
  const feedNote = summer ? 'Grazing on summer grass today.' : fedToday ? 'Fed today.' : `Hay: ${G.save.inventory.hay ?? 0}.`;
  $('animalText').textContent = `${mood} ${grown ? `Gives ${def.gives === 'egg' ? 'an egg' : 'milk'} each morning when fed and happy.` : `Grown in ${def.grows - a.age} more days.`} ${feedNote}`;
  const act = (fn: () => { ok: boolean; msg: string }) => () => { const r = fn(); toast(r.msg); if (r.ok) { play(r.msg.includes('hay') ? 'plant' : 'heart'); refreshHud(); void saveGame(); } openAnimal(id); };
  const feedBtn = $('animalFeed') as HTMLButtonElement;
  const petBtn = $('animalPet') as HTMLButtonElement;
  feedBtn.textContent = summer ? 'Grazing' : fedToday ? 'Fed today' : 'Feed hay';
  feedBtn.disabled = fedToday || (G.save.inventory.hay ?? 0) <= 0;
  petBtn.textContent = pettedToday ? 'Petted today' : 'Pet';
  petBtn.disabled = pettedToday;
  feedBtn.onclick = act(() => feedAnimal(G.save, id));
  petBtn.onclick = act(() => petAnimal(G.save, id));
  openPanel('animalPanel');
}

/** The festival table by the fountain: each season's Day 14 event, and after 3pm, the dance. */
export function openFestival() {
  const s = G.save;
  const fest = festivalFor(s.season);
  const list = $('festivalList');
  list.innerHTML = '';
  $('festivalTitle').textContent = fest.name;
  const cDone = isContestDone(s);
  const dDone = isDanceDone(s);
  $('festivalNote').textContent = festivalOn(s)
    ? fest.about
    : isFestivalDay(s) ? `${fest.name} runs 10am to 4pm.` : `${fest.name} is on ${SEASONS[s.season]} 14, 10am to 4pm, right here.`;
  if (festivalOn(s)) {
    if (cDone) {
      $('festivalPicked').textContent = `You have already taken part in ${fest.name} this season.`;
    } else if (s.season === 0) {
      // Spring: Flower bouquet contest
      const flowers = Object.keys(FLOWER_POINTS).filter((f) => (s.inventory[f] ?? 0) > 0);
      const picked: string[] = [];
      let enterBtn: HTMLButtonElement | null = null;
      let clearBtn: HTMLButtonElement | null = null;
      const draw = () => {
        $('festivalPicked').textContent = picked.length
          ? `Your bouquet (${picked.length}/3): ${picked.map((p) => ITEMS[p].name).join(', ')}`
          : 'Your bouquet (0/3): pick three flowers below';
        if (enterBtn) enterBtn.disabled = picked.length !== 3;
        if (clearBtn) clearBtn.disabled = picked.length === 0;
      };
      for (const f of flowers) {
        list.appendChild(itemRow(ITEMS[f].name, `You have ${s.inventory[f]}. Worth ${FLOWER_POINTS[f]}.`, [{ label: 'Add', soft: true, fn: () => {
          if (picked.length >= 3 || picked.filter((p) => p === f).length >= (s.inventory[f] ?? 0)) return;
          picked.push(f); draw();
        } }]));
      }
      if (flowers.length) {
        const actions = document.createElement('div');
        actions.className = 'bigrow';
        enterBtn = document.createElement('button');
        enterBtn.className = 'pbtn soft';
        enterBtn.textContent = 'Enter bouquet';
        enterBtn.onclick = () => {
          if (picked.length !== 3) return;
          const r = enterContest(G.save, picked);
          toast(r.msg);
          if (r.ok) { play('coin'); refreshHud(); void saveGame(); }
          openFestival();
        };
        clearBtn = document.createElement('button');
        clearBtn.className = 'pbtn';
        clearBtn.textContent = 'Clear';
        clearBtn.onclick = () => { picked.length = 0; draw(); };
        actions.appendChild(enterBtn);
        actions.appendChild(clearBtn);
        list.appendChild(actions);
      } else {
        list.appendChild(emptyLine('No flowers in your bag. Marigold sells daisies and sunflowers, and tulips grow on the farm.'));
      }
      draw();
    } else if (s.season === 1) {
      // Summer: River Regatta fishing contest
      $('festivalPicked').textContent = 'Pick one fish from your bag to weigh.';
      const fish = FISH_KEYS.filter((f) => (s.inventory[f] ?? 0) > 0);
      if (!fish.length) list.appendChild(emptyLine('No fish in your bag. Buy a fishing rod at the General Store and cast off the dock or pond.'));
      for (const f of fish) {
        list.appendChild(itemRow(`${FISH[f].name} × ${s.inventory[f]}`, `Value ${FISH[f].sell}.`, [{ label: 'Enter', soft: true, fn: () => {
          const r = enterRegatta(G.save, f);
          toast(r.msg);
          if (r.ok) { play('coin'); refreshHud(); void saveGame(); }
          openFestival();
        } }]));
      }
    } else if (s.season === 2) {
      // Autumn: Harvest Fair 3-item basket
      const goods = Object.keys(s.inventory).filter((k) => (s.inventory[k] ?? 0) > 0 && (ITEMS[k]?.sell ?? 0) > 0);
      const picked: string[] = [];
      let enterBtn: HTMLButtonElement | null = null;
      let clearBtn: HTMLButtonElement | null = null;
      const draw = () => {
        $('festivalPicked').textContent = picked.length
          ? `Your basket (${picked.length}/3): ${picked.map((p) => ITEMS[p].name).join(', ')}`
          : 'Your basket (0/3): pick three farm goods or cooked dishes below';
        if (enterBtn) enterBtn.disabled = picked.length !== 3;
        if (clearBtn) clearBtn.disabled = picked.length === 0;
      };
      for (const item of goods) {
        list.appendChild(itemRow(`${ITEMS[item].name} × ${s.inventory[item]}`, `Value ${ITEMS[item].sell}.`, [{ label: 'Add', soft: true, fn: () => {
          if (picked.length >= 3 || picked.filter((p) => p === item).length >= (s.inventory[item] ?? 0)) return;
          picked.push(item); draw();
        } }]));
      }
      if (goods.length) {
        const actions = document.createElement('div');
        actions.className = 'bigrow';
        enterBtn = document.createElement('button');
        enterBtn.className = 'pbtn soft';
        enterBtn.textContent = 'Enter basket';
        enterBtn.onclick = () => {
          if (picked.length !== 3) return;
          const r = enterHarvestFair(G.save, picked);
          toast(r.msg);
          if (r.ok) { play('coin'); refreshHud(); void saveGame(); }
          openFestival();
        };
        clearBtn = document.createElement('button');
        clearBtn.className = 'pbtn';
        clearBtn.textContent = 'Clear';
        clearBtn.onclick = () => { picked.length = 0; draw(); };
        actions.appendChild(enterBtn);
        actions.appendChild(clearBtn);
        list.appendChild(actions);
      } else {
        list.appendChild(emptyLine('Nothing in your bag for the harvest basket yet.'));
      }
      draw();
    } else {
      // Winter: Lantern Eve Community Feast
      $('festivalPicked').textContent = 'Share a dish or food at the feast table under the lanterns.';
      const foods = Object.keys(s.inventory).filter((k) => (s.inventory[k] ?? 0) > 0 && ITEMS[k]?.food);
      if (!foods.length) list.appendChild(emptyLine('Bring a home-cooked meal or takeaway food (pie, bread, honey) to share.'));
      for (const item of foods) {
        const homemade = item in RECIPES;
        list.appendChild(itemRow(`${ITEMS[item].name} × ${s.inventory[item]}`, homemade ? 'Home cooked (+60 hearts for everyone!)' : 'Warm treat (+30 hearts for everyone)', [{ label: 'Share', soft: true, fn: () => {
          const r = enterLanternFeast(G.save, item);
          toast(r.msg);
          if (r.ok) { play('heart'); refreshHud(); void saveGame(); }
          openFestival();
        } }]));
      }
    }
    if (s.minutes >= FESTIVAL.dance) {
      if (dDone) {
        list.appendChild(emptyLine('You have had your dance at this festival.'));
      } else {
        for (const who of LOVE_INTERESTS) {
          const label = s.spouse === who ? `Dance with ${NAMES[who]} (spouse)` : `Ask ${NAMES[who]} to dance`;
          list.appendChild(itemRow(label, '♥'.repeat(heartsOf(s, who)), [{ label: 'Dance', soft: true, fn: () => {
            const r = askToDance(G.save, who); toast(r.msg); if (r.yes) { play('kiss'); void saveGame(); } openFestival();
          } }]));
        }
      }
    }
  } else {
    $('festivalPicked').textContent = '';
  }
  openPanel('festivalPanel');
}

/** The farmhouse stove: cook home meals from crops, eggs, milk, honey and fish. */
export function openKitchen() {
  const list = $('cookList');
  list.innerHTML = '';
  const s = G.save;
  for (const [id, r] of Object.entries(RECIPES)) {
    const ingText = Object.entries(r.ingredients).map(([k, n]) => {
      if (k === 'any_fish') {
        const have = FISH_KEYS.reduce((acc, fk) => acc + (s.inventory[fk] ?? 0), 0);
        return `any fish (${have}/${n})`;
      }
      return `${ITEMS[k]?.name.toLowerCase() ?? k} (${s.inventory[k] ?? 0}/${n})`;
    }).join(', ');
    list.appendChild(itemRow(r.name, `${ingText} · +${r.energy} energy · sells ${r.sell}`, [{
      label: 'Cook', soft: true, disabled: !canCook(s, id),
      fn: () => {
        const res = cookRecipe(G.save, id);
        toast(res.msg);
        if (res.ok) { play('cook'); refreshHud(); void saveGame(); }
        openKitchen();
      },
    }]));
  }
  openPanel('cookPanel');
}

/** Tactile cast-and-reel fishing panel for the dock, riverbank or farm pond. */
export function openFishing(spot: 'pond' | 'river' | 'dock') {
  clearFishTimers();
  const names = { pond: 'Farm Pond', river: 'Hollow River', dock: 'Town Dock' };
  $('fishTitle').textContent = `Fishing at the ${names[spot]}`;
  const note = $('fishNote');
  const bob = $('fishBob');
  const btn = $('fishAct') as HTMLButtonElement;
  let phase: 'idle' | 'waiting' | 'bite' = 'idle';

  const reset = (msg: string) => {
    clearFishTimers();
    phase = 'idle';
    bob.classList.remove('bite');
    bob.style.left = '48%';
    note.textContent = msg;
    btn.textContent = 'Cast line';
    btn.disabled = G.save.energy < FISH_ENERGY;
  };

  reset(G.save.energy < FISH_ENERGY
    ? 'Too tired to cast. Eat a meal or sleep first.'
    : `Tap Cast line (${FISH_ENERGY} energy), then tap Reel as soon as the bobber flashes gold!`);

  btn.onclick = () => {
    if (phase === 'idle') {
      if (G.save.energy < FISH_ENERGY) { reset('Too tired to cast. Eat a meal or sleep first.'); return; }
      phase = 'waiting';
      play('water');
      note.textContent = 'Line out... wait for a tug on the bobber.';
      btn.textContent = 'Waiting...';
      bob.style.left = `${30 + Math.floor(Math.random() * 40)}%`;
      const waitMs = 1100 + Math.floor(Math.random() * 1400);
      fishTimers.push(window.setTimeout(() => {
        phase = 'bite';
        bob.classList.add('bite');
        play('bite');
        note.textContent = 'Bite! Tap Reel now!';
        btn.textContent = 'Reel in!';
        fishTimers.push(window.setTimeout(() => {
          if (phase !== 'bite') return;
          const r = finishCast(G.save, spot, false);
          toast(r.msg);
          refreshHud();
          void saveGame();
          reset('Too slow, it slipped away! Cast again?');
        }, 1700));
      }, waitMs));
    } else if (phase === 'waiting') {
      const r = finishCast(G.save, spot, false);
      toast(r.msg);
      refreshHud();
      void saveGame();
      reset('Pulled too soon! Wait for the bobber to flash gold.');
    } else if (phase === 'bite') {
      clearFishTimers();
      const r = finishCast(G.save, spot, true);
      toast(r.msg);
      if (r.ok && r.caught) play('catch');
      refreshHud();
      void saveGame();
      reset(`${r.msg} Cast again?`);
    }
  };
  openPanel('fishPanel');
}

/** Wedding ceremony in Hollow Square: plays automatically on wedding morning. */
export function openWedding(onDone?: () => void) {
  const who = G.save.engaged;
  if (!who) { onDone?.(); return; }
  const lines = weddingScript(who);
  const farmer = G.save.profile?.name ?? 'Farmer';
  let idx = 0;
  const face = $('weddingFace') as HTMLImageElement;
  const speakerEl = $('weddingSpeaker');
  const lineEl = $('weddingLine');
  const nextBtn = $('weddingNext') as HTMLButtonElement;

  const render = () => {
    const [sp, mood, text] = lines[idx];
    const spoken = text.replace(/\{name\}/g, farmer);
    speakerEl.textContent = sp === 'you' ? farmer : (NAMES[sp] ?? sp);
    lineEl.textContent = spoken;
    if (sp !== 'you') face.src = `assets/portraits/${sp}_${mood || 'neutral'}.png`;
    nextBtn.textContent = idx === lines.length - 1 ? 'I do!' : 'Next';
  };
  render();

  nextBtn.onclick = () => {
    if (idx < lines.length - 1) { idx++; render(); return; }
    const res = completeWedding(G.save);
    closePanels();
    if (res.ok) {
      const k = $('kiss');
      (k.querySelector('.a') as HTMLImageElement).src = `assets/portraits/${who}_shy.png`;
      k.classList.add('on');
      play('kiss');
      window.setTimeout(() => k.classList.remove('on'), 2600);
      toast(res.msg);
      refreshHud();
      void saveGame();
    }
    onDone?.();
  };
  openPanel('weddingPanel');
}

/** Baby arrival card: lets the farmer name their baby and places them in the nursery. */
export function openBaby(onDone?: () => void) {
  const msg = $('babyMsg');
  const input = $('babyName') as HTMLInputElement;
  msg.textContent = '';
  const defaults = ['Pippin', 'Willow', 'Clover', 'Maple', 'Sunny'];
  input.value = defaults[Math.floor(Math.random() * defaults.length)];
  const saveBtn = $('babySave') as HTMLButtonElement;
  saveBtn.onclick = () => {
    const r = welcomeBaby(G.save, input.value);
    if (!r.ok) { msg.textContent = r.msg; return; }
    closePanels();
    play('heart');
    toast(r.msg);
    refreshHud();
    void saveGame();
    onDone?.();
  };
  openPanel('babyPanel');
}

/** Checks for pending family ceremonies (wedding morning or baby arrival) after waking. */
export function checkFamilyEvents(onDone?: () => void) {
  if (G.save.weddingPending && G.save.engaged) { openWedding(onDone); return; }
  if (G.save.babyPending && G.save.spouse && !G.save.child) { openBaby(onDone); return; }
  onDone?.();
}

export function openShip() {
  const list = $('shipList');
  list.innerHTML = '';
  $('shipCoins').textContent = String(G.save.coins);
  const produce = Object.keys(ITEMS).filter((k) => ITEMS[k].sell);
  let any = false;
  for (const item of produce) {
    const have = G.save.inventory[item] ?? 0;
    const boxed = G.save.shipping[item] ?? 0;
    if (!have && !boxed) continue;
    any = true;
    list.appendChild(itemRow(
      ITEMS[item].name,
      `In your bag: ${have}. In the box: ${boxed}. Sells for ${ITEMS[item].sell} coins.`,
      [
        {
          label: 'Ship one', disabled: have <= 0,
          fn: () => { moveToBox(item, 1); },
        },
        {
          label: 'Ship all', soft: true, disabled: have <= 0,
          fn: () => { moveToBox(item, have); },
        },
        {
          label: 'Take back', disabled: boxed <= 0,
          fn: () => {
            G.save.shipping[item] = boxed - 1;
            if (!G.save.shipping[item]) delete G.save.shipping[item];
            G.save.inventory[item] = have + 1;
            openShip();
            void saveGame();
          },
        },
      ],
    ));
  }
  if (!any) list.appendChild(emptyLine('Nothing to ship yet. Ripe crops, picked with the Hand, can go in the box.'));
  openPanel('shipPanel');
}

function moveToBox(item: string, n: number) {
  const have = G.save.inventory[item] ?? 0;
  const put = Math.min(n, have);
  if (put <= 0) return;
  markStep('ship');
  G.save.inventory[item] = have - put;
  if (!G.save.inventory[item]) delete G.save.inventory[item];
  G.save.shipping[item] = (G.save.shipping[item] ?? 0) + put;
  openShip();
  void saveGame();
}

export function openSeedPop() {
  const list = $('seedList');
  list.innerHTML = '';
  const seeds = ownedSeeds();
  if (!seeds.length) list.appendChild(emptyLine('No seeds in the bag. The General Store in town sells them.'));
  for (const seed of seeds) {
    list.appendChild(itemRow(ITEMS[seed].name, `You have ${G.save.inventory[seed]}`, [{
      label: G.selectedSeed === seed ? 'In hand' : 'Take', soft: true,
      fn: () => {
        G.selectedSeed = seed;
        G.selectedTool = 'seeds';
        closePanels();
        refreshHud();
      },
    }]));
  }
  openPanel('seedPop');
}

export function askSleep(onYes: () => void) {
  openPanel('sleepPanel');
  $('sleepYes').onclick = () => { closePanels(); onYes(); };
  $('sleepNo').onclick = () => closePanels();
}

/** The morning card. Resolves when the player taps the button. */
export function showSummary(summary: { title: string; lines: string[] }): Promise<void> {
  if (summary.lines.some((l) => /shipped/i.test(l))) play('coin');
  $('summaryTitle').textContent = summary.title;
  const box = $('summaryLines');
  box.innerHTML = '';
  for (const line of summary.lines) {
    const div = document.createElement('div');
    div.textContent = line;
    box.appendChild(div);
  }
  openPanel('summaryPanel');
  return new Promise((resolve) => {
    $('summaryOk').onclick = () => { closePanels(); resolve(); };
  });
}

export function fade(on: boolean) {
  $('fade').classList.toggle('on', on);
}

const LOCKED_PANELS = ['weddingPanel', 'babyPanel', 'summaryPanel', 'setupPanel', 'unlockPanel', 'letterPanel'];

/** Closes normal chat before opening a HUD panel, or blocks opening during a heart scene or mandatory modal. */
function canOpenHudPanel(): boolean {
  if (G.locked || !G.save.profile) return false;
  if (LOCKED_PANELS.some((id) => $(id).classList.contains('open'))) return false;
  if ($('talk').classList.contains('open')) {
    if (!$('sceneBar').classList.contains('hidden')) return false;
    document.dispatchEvent(new CustomEvent('hh-close-talk'));
  }
  return true;
}

export function initUI() {
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (LOCKED_PANELS.some((id) => $(id).classList.contains('open'))) return;
    if ($('talk').classList.contains('open') && $('sceneBar').classList.contains('hidden')) {
      document.dispatchEvent(new CustomEvent('hh-close-talk'));
      return;
    }
    if (PANELS.some((id) => $(id).classList.contains('open'))) closePanels();
  });
  $('babyName').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); $('babySave').click(); }
  });
  document.querySelectorAll('.tool').forEach((b) => {
    const el = b as HTMLElement;
    const kind = el.dataset.tool as typeof G.selectedTool;
    const img = el.querySelector('img')!;
    img.src = drawToolIcon(kind).toDataURL();
    el.addEventListener('click', () => selectTool(kind));
  });
  $('bagBtn').addEventListener('click', () => { if (canOpenHudPanel()) openBag(); });
  $('gearBtn').addEventListener('click', () => {
    if (!canOpenHudPanel()) return;
    $('farmCode').textContent = farmId();
    openPanel('settingsPanel');
  });
  document.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', closePanels));
  document.addEventListener('hh-guide', refreshGuide);
  $('letterOk').addEventListener('click', () => {
    if (G.save.guide) G.save.guide.seen = true;
    closePanels();
    refreshGuide();
    void saveGame();
  });
  $('letterBtn').addEventListener('click', openLetter);
  $('infoOk').addEventListener('click', closePanels);
  $('friendsBtn').addEventListener('click', openFriends);
  const drawSound = () => { $('soundBtn').textContent = soundOn() ? 'Sound: on' : 'Sound: off'; };
  drawSound();
  $('soundBtn').addEventListener('click', () => { setSound(!soundOn()); drawSound(); });
  $('toLogin').addEventListener('click', () => { $('loginMsg').textContent = ''; openPanel('loginPanel'); });
  $('toSetup').addEventListener('click', () => openPanel('setupPanel'));
  const loginGo = $('loginGo') as HTMLButtonElement;
  loginGo.addEventListener('click', async () => {
    if (loginGo.disabled) return;
    const name = ($('loginName') as HTMLInputElement).value.trim();
    const pw = ($('loginPw') as HTMLInputElement).value;
    if (!name || !pw) { $('loginMsg').textContent = 'Type your farmer\'s name and password.'; return; }
    loginGo.disabled = true;
    try {
      if (await logIn(name, pw)) { location.reload(); return; }
      $('loginMsg').textContent = 'That name and password do not match. Try again.';
      ($('loginPw') as HTMLInputElement).value = '';
    } finally {
      loginGo.disabled = false;
    }
  });
  $('logoutBtn').addEventListener('click', async () => {
    await saveGame();
    blockSaves();
    logOut();
    location.reload();
  });
  for (const l of FARMER_LOOKS) $(`pick-${l.key}`).addEventListener('click', () => pickLook(l.key));
  for (const a of ['backpack', 'purse', 'none']) $(`pick-acc-${a}`).addEventListener('click', () => pickAcc(a));
  $('stallChat').addEventListener('click', () => {
    closePanels();
    document.dispatchEvent(new CustomEvent('hh-chat', { detail: 'marigold' }));
  });
  const setupGo = $('setupGo') as HTMLButtonElement;
  setupGo.addEventListener('click', async () => {
    if (setupGo.disabled) return;
    const say = (msg: string) => { $('setupMsg').textContent = msg; };
    say('');
    const name = ($('setupName') as HTMLInputElement).value.trim();
    if (!name) { say('Your farmer needs a name.'); return; }
    if (!nameIsKind(name) || nameIsTaken(name)) { say('That name will not do here. Pick another one.'); return; }
    const pw = ($('setupPw') as HTMLInputElement).value;
    const pw2 = ($('setupPw2') as HTMLInputElement).value;
    if (pw.length < 4) { say('The password needs at least 4 characters.'); return; }
    if (pw !== pw2) { say('The passwords do not match. Type them again.'); return; }
    setupGo.disabled = true;
    try {
      try {
        const r = await fetch(`api/name/${encodeURIComponent(name)}`);
        if (r.ok && (await r.json()).taken) { say('Another farmer already goes by that name. If that farmer is you, use the log in button at the top of this panel.'); return; }
      } catch { /* the server keeps the final word when the farm is saved */ }
      G.save.profile = { name, gender: setupLook.gender, look: setupLook.key, accessory: setupAcc };
      const kept = await setFarmPassword(pw);
      if (!kept) say('The password could not be kept just now. Your farm code still opens the farm.');
      await saveGame();
      location.reload(); // come back in as the farmer just chosen, letter waiting
    } finally {
      setupGo.disabled = false;
    }
  });
  const unlockGo = $('unlockGo') as HTMLButtonElement;
  unlockGo.addEventListener('click', async () => {
    if (unlockGo.disabled) return;
    const pw = ($('unlockPw') as HTMLInputElement).value;
    unlockGo.disabled = true;
    try {
      if (await unlockFarm(pw)) { location.reload(); return; }
      $('unlockMsg').textContent = 'That password did not work. Try again.';
      ($('unlockPw') as HTMLInputElement).value = '';
    } finally {
      unlockGo.disabled = false;
    }
  });
  $('stepsHide').addEventListener('click', () => {
    if (G.save.guide) G.save.guide.off = true;
    refreshGuide();
    void saveGame();
  });
  $('useCode').addEventListener('click', () => {
    const value = ($('farmCodeInput') as HTMLInputElement).value.trim();
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) {
      toast('That does not look like a farm code. Check it and try again.');
      return;
    }
    useFarmId(value);
    blockSaves(); // the reload must not save this farm over the one we are joining
    location.reload();
  });
  refreshHud();
  postLoadPanels();
}

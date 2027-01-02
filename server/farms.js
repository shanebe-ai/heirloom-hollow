// Farm saves: one JSON file per farm in a saves folder outside public/.
// No accounts in Milestone 1: the farm id is a random UUID the player's
// browser makes up and keeps, and it doubles as the farm code they can
// type in on another device. Writes go to a temp file and are renamed
// over the old save, so a crash mid write cannot corrupt a farm.
import { mkdir, readFile, readdir, rename, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { CROPS, ITEMS, GUIDE_STEP_IDS, FARMER_LOOKS, WEATHERS, ANIMALS, FARM_BUILDINGS, nameIsKind, nameIsTaken, nameFold } from '../shared/rules.js';
import { TASTES, LOVE_INTERESTS } from '../shared/hearts.js';
import { SCENES } from '../shared/scenes.js';

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TILE_KEY_RE = /^(\d{1,2}),(\d{1,2})$/;
export const MAX_SAVE_BYTES = 64 * 1024;

export function validFarmId(id) {
  return typeof id === 'string' && ID_RE.test(id);
}

const num = (v, min, max) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const counts = (v) => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out = {};
  for (const [k, n] of Object.entries(v)) {
    if (!(k in ITEMS) || !num(n, 0, 100000) || !Number.isInteger(n)) return null;
    if (n > 0) out[k] = n;
  }
  return out;
};

/** Checks a save body from a player and returns a clean copy, or null when
 *  anything is off. The client is trusted to play fair, not to be careful:
 *  this keeps a broken or hostile body from reaching the disk. */
export function validateSave(body, opts = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  if (body.version !== 1) return null;
  if (!num(body.day, 1, 14) || !num(body.season, 0, 3) || !num(body.year, 1, 9999)) return null;
  if (!num(body.minutes, 0, 26 * 60) || !num(body.coins, 0, 100000000)) return null;
  if (!num(body.energy, 0, 100) || !num(body.can, 0, body.bigCan === true ? 40 : 20)) return null;
  const inventory = counts(body.inventory);
  const shipping = counts(body.shipping);
  if (!inventory || !shipping) return null;

  if (!body.tiles || typeof body.tiles !== 'object' || Array.isArray(body.tiles)) return null;
  const tileEntries = Object.entries(body.tiles);
  if (tileEntries.length > 700) return null;
  const tiles = {};
  for (const [key, t] of tileEntries) {
    const m = TILE_KEY_RE.exec(key);
    if (!m || Number(m[1]) > 29 || Number(m[2]) > 21) return null;
    if (!t || typeof t !== 'object' || typeof t.tilled !== 'boolean') return null;
    const tile = { tilled: t.tilled };
    if (t.crop !== undefined) {
      if (!(t.crop in CROPS) || !num(t.age ?? 0, 0, 99)) return null;
      tile.crop = t.crop;
      tile.age = t.age ?? 0;
    }
    if (t.watered !== undefined) {
      if (typeof t.watered !== 'boolean') return null;
      tile.watered = t.watered;
    }
    if (t.dead !== undefined) {
      if (typeof t.dead !== 'boolean') return null;
      tile.dead = t.dead;
    }
    if (t.fert === true) tile.fert = true;
    tiles[key] = tile;
  }

  const p = body.player;
  if (!p || !['farm', 'house', 'town', 'ranch'].includes(p.scene)) return null;
  // The town is a bigger map than the farm.
  if (!num(p.x, 0, p.scene === 'town' ? 39 : 29) || !num(p.y, 0, p.scene === 'town' ? 29 : 21)) return null;

  const save = {
    version: 1,
    day: Math.floor(body.day),
    season: Math.floor(body.season),
    year: Math.floor(body.year),
    minutes: Math.floor(body.minutes),
    coins: Math.floor(body.coins),
    energy: Math.floor(body.energy),
    can: Math.floor(body.can),
    inventory,
    shipping,
    tiles,
    player: { x: Math.floor(p.x), y: Math.floor(p.y), scene: p.scene },
  };
  if (body.bigCan === true) save.bigCan = true;
  if (body.rod === true) save.rod = true;
  // Today's meals, so the café's once a day rule survives a reload.
  const meals = body.meals;
  if (meals && typeof meals === 'object' && typeof meals.stamp === 'string' && /^\d{1,4}-\d-\d{1,2}$/.test(meals.stamp) && Array.isArray(meals.had)) {
    save.meals = { stamp: meals.stamp, had: [...new Set(meals.had.filter((f) => ['tea', 'pie', 'bread', 'honey'].includes(f) || Boolean(ITEMS[f]?.food)))] };
  }

  // The farmer's name and who they play as ride along when they are the
  // right shape. Names are short, plain, and safe to show anywhere.
  // A name the game keeps for its own people is refused, except by the
  // farmer who already had it before it was kept: she keeps her name.
  if (body.profile && typeof body.profile === 'object' && !Array.isArray(body.profile)) {
    const name = typeof body.profile.name === 'string' ? body.profile.name.trim().slice(0, 16) : '';
    const alreadyHers = typeof opts.existingName === 'string' && nameFold(opts.existingName) === nameFold(name);
    if (name && /^[\p{L}\p{N} '\-]+$/u.test(name) && nameIsKind(name) && (!nameIsTaken(name) || alreadyHers) && (body.profile.gender === 'girl' || body.profile.gender === 'boy')) {
      save.profile = { name, gender: body.profile.gender };
      if (FARMER_LOOKS.some((l) => l.key === body.profile.look)) save.profile.look = body.profile.look;
      if (['backpack', 'purse', 'none'].includes(body.profile.accessory)) save.profile.accessory = body.profile.accessory;
    }
  }

  // The first steps guide rides along when it is the right shape; unknown
  // step ids are dropped rather than trusted.
  if (body.guide && typeof body.guide === 'object' && !Array.isArray(body.guide)) {
    const done = Array.isArray(body.guide.done)
      ? [...new Set(body.guide.done.filter((d) => GUIDE_STEP_IDS.includes(d)))]
      : [];
    save.guide = { seen: body.guide.seen === true, off: body.guide.off === true, done };
  }

  // Hearts and their bookkeeping: only known people, only whole numbers in range.
  const perPerson = (v, max) => {
    if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
    const out = {};
    for (const [who, n] of Object.entries(v)) if (TASTES[who] && num(n, 0, max) && Number.isInteger(n)) out[who] = n;
    return Object.keys(out).length ? out : undefined;
  };
  const hearts = perPerson(body.hearts, 1000);
  if (hearts) save.hearts = hearts;
  const talked = perPerson(body.talked, 1_000_000);
  if (talked) save.talked = talked;
  const gifted = perPerson(body.gifted, 1_000_000);
  if (gifted) save.gifted = gifted;
  if (Array.isArray(body.scenesSeen)) {
    const ids = new Set(SCENES.map((s) => s.id));
    const seen = [...new Set(body.scenesSeen.filter((id) => ids.has(id)))];
    if (seen.length) save.scenesSeen = seen;
  }
  if (typeof body.steady === 'string' && LOVE_INTERESTS.includes(body.steady)) save.steady = body.steady;
  const steadyDeclined = perPerson(body.steadyDeclined, 1_000_000);
  if (steadyDeclined) save.steadyDeclined = steadyDeclined;
  // Family: engagement, wedding, spouse and baby.
  if (typeof body.engaged === 'string' && LOVE_INTERESTS.includes(body.engaged)) save.engaged = body.engaged;
  if (num(body.weddingDay, 1, 1_000_000) && Number.isInteger(body.weddingDay)) save.weddingDay = body.weddingDay;
  if (body.weddingPending === true) save.weddingPending = true;
  if (typeof body.spouse === 'string' && LOVE_INTERESTS.includes(body.spouse)) save.spouse = body.spouse;
  if (num(body.marriedDay, 1, 1_000_000) && Number.isInteger(body.marriedDay)) save.marriedDay = body.marriedDay;
  if (body.babyPending === true) save.babyPending = true;
  if (body.child && typeof body.child === 'object' && !Array.isArray(body.child)) {
    const cname = typeof body.child.name === 'string' ? body.child.name.replace(/[^\p{L}\p{N} '\-]/gu, '').trim().slice(0, 16) : '';
    if (cname && nameIsKind(cname) && !nameIsTaken(cname) && num(body.child.born, 1, 1_000_000) && Number.isInteger(body.child.born)) {
      const cuddled = num(body.child.cuddled ?? -1, -1, 1_000_000) ? Math.floor(body.child.cuddled ?? -1) : -1;
      save.child = { name: cname, born: body.child.born, cuddled };
    }
  }
  if (body.sound === true) save.sound = true;

  // Seasons: the day's weather, farm buildings, animals and festivals done.
  if (WEATHERS.includes(body.weather)) save.weather = body.weather;
  if (body.buildings && typeof body.buildings === 'object' && !Array.isArray(body.buildings)) {
    const b = Object.fromEntries(Object.keys(FARM_BUILDINGS).filter((k) => body.buildings[k] === true).map((k) => [k, true]));
    if (Object.keys(b).length) save.buildings = b;
  }
  if (Array.isArray(body.animals)) {
    const animals = body.animals.slice(0, 6).filter((a) => a && ANIMALS[a.kind] && typeof a.id === 'string' && typeof a.name === 'string'
      && num(a.happy, 0, 100) && num(a.age, 0, 100000) && num(a.fed, -1, 1_000_000) && num(a.petted, -1, 1_000_000))
      .map((a) => {
        const cleanName = a.name.replace(/[^\p{L}\p{N} ']/gu, '').trim().slice(0, 12) || ANIMALS[a.kind].name;
        return { id: a.id.slice(0, 24), kind: a.kind, name: cleanName, happy: Math.floor(a.happy), age: Math.floor(a.age), fed: Math.floor(a.fed), petted: Math.floor(a.petted) };
      });
    if (animals.length) save.animals = animals;
  }
  if (Array.isArray(body.festivalsDone)) {
    const done = [...new Set(body.festivalsDone.filter((f) => typeof f === 'string' && /^\d{1,4}(-[0-3])?-(contest|dance)$/.test(f)))];
    if (done.length) save.festivalsDone = done;
  }

  // Chat memory rides along when it is the right shape, capped like the client keeps it.
  if (body.chatMemory && typeof body.chatMemory === 'object' && !Array.isArray(body.chatMemory)) {
    const mem = {};
    for (const [who, list] of Object.entries(body.chatMemory)) {
      if (!Array.isArray(list)) continue;
      const clean = list.slice(-8).filter((h) => h && typeof h.from === 'string' && typeof h.text === 'string')
        .map((h) => ({ from: h.from.slice(0, 40), text: h.text.slice(0, 240) }));
      if (clean.length) mem[who.slice(0, 40)] = clean;
    }
    if (Object.keys(mem).length) save.chatMemory = mem;
  }
  return save;
}

export class FarmStore {
  constructor(dir) {
    this.dir = dir;
    this.ready = mkdir(dir, { recursive: true });
  }

  path(id) {
    return join(this.dir, `${id}.json`);
  }

  async load(id) {
    try {
      return JSON.parse(await readFile(this.path(id), 'utf8'));
    } catch {
      return null;
    }
  }

  /** How many farms were played today and this week, and in all: counts only, never names. */
  async activity(now = Date.now()) {
    await this.ready;
    const out = { today: 0, week: 0, total: 0 };
    for (const f of await readdir(this.dir)) {
      if (!f.endsWith('.json') || !validFarmId(f.slice(0, -5))) continue;
      const age = now - (await stat(join(this.dir, f))).mtimeMs;
      out.total++;
      if (age < 86400000) out.today++;
      if (age < 7 * 86400000) out.week++;
    }
    return out;
  }

  async store(id, save) {
    await this.ready;
    const tmp = `${this.path(id)}.${process.pid}.${randomBytes(6).toString('hex')}.tmp`;
    await writeFile(tmp, JSON.stringify(save));
    await rename(tmp, this.path(id));
  }
}

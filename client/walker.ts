// What the outdoor scenes share: the farmer walking by tap or keys, the clock
// and nightfall, passing out at 2am, the townsfolk following their schedules,
// name labels, and talking to anyone. The farm and the town each extend it
// with their own map and their own things to tap.
import Phaser from 'phaser';
import { T } from './world';
import { G, saveGame, sleepNight, farmerKey, farmerPack, GAME_MIN_PER_MS, clockLabel } from './state';
import { anyPanelOpen, closePanels, fade, openStall, toast, openGiftPicker, selectTool, refreshHud } from './ui';
import { heartsOf, talkedTo, giveGift, canGift, isBirthday, dayIndex } from '../shared/hearts.js';
import { propose } from '../shared/family.js';
import { sceneFor, type Scene, type SceneLine } from '../shared/scenes.js';
import { play } from './sound';
import { SEASONS, DAY_END, TIRED_BELOW } from '../shared/rules.js';
import { SPOTS, BUILDING } from '../shared/town.js';
import { PEOPLE, whereIs, homeOf, homeScene, SCENE_ORDER } from '../shared/schedules.js';

export type Dir = 'down' | 'left' | 'right' | 'up';
export const DIRS: Dir[] = ['down', 'left', 'right', 'up'];
type Pt = { x: number; y: number };

/** Everyone's name as the farmer sees it, and a written line each for when the server cannot be reached. */
export const NAMES: Record<string, string> = {
  rosie: 'Rosie', kai: 'Kai', mira: 'Mira', theo: 'Theo', june: 'June', silas: 'Silas', amara: 'Amara', priya: 'Priya', hana: 'Hana',
  mayor: 'Mayor Barnaby', pip: 'Pip', poppy: 'Poppy', fennick: 'Old Fennick', ines: 'Doctor Ines', tibbs: 'Mrs. Tibbs',
  wren: 'Wren', ollie: 'Ollie', clementine: 'Clementine', benji: 'Benji', gull: 'Captain Gull', lottie: 'Lottie', hugo: 'Hugo',
  jed: 'Jed', marigold: 'Marigold',
};
const OFFLINE_LINES = ['Oh, hello there. Lovely day for it.', 'Settling in all right on the old farm?', 'Hazel would have liked you, I think.'];

export const ALL_SHEETS = [...PEOPLE];

const BRAMBLE_LINES = [
  'Bramble flicks an ear at you, then yawns.',
  'Bramble watches the pond. He has seen a great many springs.',
  'Bramble lets you scratch behind his notched ear. Just this once.',
];

export interface Person {
  key: string;
  name: string;
  sprite: Phaser.GameObjects.Sprite;
  label: Phaser.GameObjects.Text;
  path: Pt[];
  dir: Dir;
  /** The spot name they are heading for or standing at, and that tile. */
  at: string;
  goal: Pt;
  leaving: boolean;
  /** While chatting, they hold still. */
  held: boolean;
  shownUntil: number;
}

type Memory = Record<string, { from: string; text: string }[]>;

export interface TalkTarget {
  key: string;
  name: string;
}

export interface TalkHost {
  chatWith: TalkTarget | null;
  waiting: boolean;
  inScene: boolean;
  closeTalk(force?: boolean): void;
  gift(who: TalkTarget, item: string): Promise<void>;
  ask(who: TalkTarget, said: string, gift?: string, birthday?: boolean): Promise<void>;
  proposeTo?(who: TalkTarget): Promise<void>;
  sceneStep?(): void;
  sceneChoose?(yes: boolean): void;
}

/** The live scene owning the chat box, for DOM handlers wired once on the page. */
let active: TalkHost | null = null;
let domWired = false;

export function setActiveTalkHost(host: TalkHost) { active = host; }
export function clearActiveTalkHost(host: TalkHost) { if (active === host) active = null; }

export function wireTalkDom() {
  if (domWired) return;
  domWired = true;
  document.getElementById('talk')!.addEventListener('pointerdown', (e) => e.stopPropagation());
  document.getElementById('bye')!.addEventListener('click', () => active?.closeTalk());
  document.getElementById('giftBtn')!.addEventListener('click', () => {
    const who = active?.chatWith;
    if (!who || active!.waiting || active!.inScene) return;
    if (!canGift(G.save, who.key)) { toast(`You have already given ${who.name} something today.`); return; }
    openGiftPicker(who.name, (item) => void active?.gift(who, item));
  });
  document.getElementById('proposeBtn')!.addEventListener('click', () => {
    const who = active?.chatWith;
    if (!who || active!.waiting || active!.inScene) return;
    void active?.proposeTo?.(who);
  });
  document.getElementById('sceneNext')!.addEventListener('click', () => active?.sceneStep?.());
  document.getElementById('sceneYes')!.addEventListener('click', () => active?.sceneChoose?.(true));
  document.getElementById('sceneNo')!.addEventListener('click', () => active?.sceneChoose?.(false));
  document.getElementById('say')!.addEventListener('submit', (e) => {
    e.preventDefault();
    const input = document.getElementById('said') as HTMLInputElement;
    const text = input.value.trim();
    if (text && active?.chatWith && !active.waiting) { input.value = ''; void active.ask(active.chatWith, text); }
  });
}

export abstract class Walker extends Phaser.Scene implements TalkHost {
  abstract readonly where: 'farm' | 'town' | 'ranch';
  /** Where people walk in and out of this map, towards the maps west and east of it. */
  abstract gates(): { west?: Pt; east?: Pt };
  cols = 0;
  rows = 0;
  blocked: boolean[][] = [];
  player!: Phaser.GameObjects.Sprite;
  playerPack?: Phaser.GameObjects.Sprite;
  packKey = '';
  playerPath: Pt[] = [];
  playerDir: Dir = 'down';
  people: Person[] = [];
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  night!: Phaser.GameObjects.Rectangle;
  tint!: Phaser.GameObjects.Rectangle;
  sky!: Phaser.GameObjects.Graphics;
  motes: { x: number; y: number; v: number; d: number }[] = [];
  flashUntil = 0;
  marker!: Phaser.GameObjects.Graphics;
  talking = false;
  talkTarget: Person | 'bramble' | null = null;
  chatWith: Person | null = null;
  waiting = false;
  memory: Memory = {};
  busy = false;
  lastTile = { x: -1, y: -1 };
  lastSync = -1e9;

  /** Fires when the farmer reaches what they walked to; the scene adds its own targets. */
  abstract arrivedAt(): boolean;
  /** Called every frame once the farmer has moved to a new tile. Return true if the scene changed. */
  abstract onTile(here: Pt): boolean;

  /** Clears any pending walk/interact target so a new tap never leaves an old one behind. */
  clearTargets() { this.talkTarget = null; }
  /** Keyboard interact (Space/Enter/E) aimed at the tile in front of the farmer. */
  interactAhead(_x: number, _y: number): boolean { return false; }

  canvasTex(key: string, make: () => HTMLCanvasElement) {
    if (!this.textures.exists(key)) this.textures.addCanvas(key, make());
  }

  /** Per visit setup shared by both scenes. Phaser reuses the scene object, so everything starts over. */
  beginVisit(placeName: string) {
    (window as unknown as { hhG: typeof G }).hhG = G; // handy for testing in the browser
    this.people = [];
    this.playerPath = [];
    this.clearTargets();
    this.talking = false;
    this.inScene = false;
    this.heartScene = null;
    this.chatWith = null;
    this.waiting = false;
    this.busy = false;
    this.flashUntil = 0;
    this.lastTile = { x: -1, y: -1 };
    this.lastSync = -1e9;
    document.body.classList.remove('indoors');
    document.getElementById('where')!.textContent = placeName;
    this.memory = G.save.chatMemory ?? {};
  }

  addPlayer(start: Pt) {
    this.player = this.add.sprite(start.x * T + 16, start.y * T + 28, farmerKey(), 1).setOrigin(0.5, 1);
    this.packKey = farmerPack();
    this.playerPack = this.packKey ? this.add.sprite(start.x * T + 16, start.y * T + 28, this.packKey, 1).setOrigin(0.5, 1) : undefined;
    this.marker = this.add.graphics().setDepth(-5);
  }

  finishSetup() {
    this.night = this.add.rectangle(0, 0, this.cols * T, this.rows * T, 0x1a1840, 0).setOrigin(0).setDepth(9000);
    this.tint = this.add.rectangle(0, 0, this.cols * T, this.rows * T, 0xffffff, 0).setOrigin(0).setDepth(8998);
    this.sky = this.add.graphics().setDepth(8999);
    this.motes = Array.from({ length: 120 }, () => ({ x: Math.random(), y: Math.random(), v: 0.6 + Math.random() * 0.6, d: Math.random() * 6.28 }));
    const cam = this.cameras.main;
    cam.setBounds(0, 0, this.cols * T, this.rows * T);
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    this.fitZoom();
    const onResize = () => this.fitZoom();
    this.scale.on('resize', onResize);
    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,ENTER,E,ONE,TWO,THREE,FOUR', false) as Record<string, Phaser.Input.Keyboard.Key>;
    this.syncPeople(true);
    this.tickClock(0);
    // Another panel's chat button (Marigold's stall) asks for a conversation by name.
    const onChat = (e: Event) => {
      const person = this.people.find((p) => p.key === (e as CustomEvent).detail);
      if (person) this.openTalk(person);
    };
    const onCloseTalk = () => { if (this.talking && !this.inScene) this.closeTalk(); };
    document.addEventListener('hh-chat', onChat);
    document.addEventListener('hh-close-talk', onCloseTalk);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      document.removeEventListener('hh-chat', onChat);
      document.removeEventListener('hh-close-talk', onCloseTalk);
      clearActiveTalkHost(this);
    });
    wireTalkDom();
    setActiveTalkHost(this);
  }

  /** Roughly 10 tiles across on a phone, more on a bigger screen. */
  fitZoom() {
    const w = this.scale.width, h = this.scale.height;
    const z = Math.max(1, Math.min(4, Math.round((Math.min(w, h * 1.4) / (10 * T)) * 2) / 2));
    this.cameras.main.setZoom(z);
  }

  tileOf(s: Phaser.GameObjects.Sprite): Pt { return { x: Math.floor(s.x / T), y: Math.floor((s.y - 4) / T) }; }

  free(x: number, y: number) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows && !this.blocked[y][x]; }

  /** Breadth first search on the tile grid. With `beside`, stop next to the target instead of on it. */
  findPath(from: Pt, to: Pt, beside: boolean): Pt[] {
    const W = this.cols;
    const goal = (x: number, y: number) => beside ? Math.abs(x - to.x) + Math.abs(y - to.y) === 1 : x === to.x && y === to.y;
    if (!beside && !this.free(to.x, to.y)) {
      // Tapped on a tree or a wall: walk to the nearest open tile instead.
      let best: Pt | null = null, bd = 1e9;
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const x = to.x + dx, y = to.y + dy, d = dx * dx + dy * dy;
        if (this.free(x, y) && d < bd) { bd = d; best = { x, y }; }
      }
      if (!best) return [];
      to = best;
    }
    const prev = new Map<number, number>();
    const id = (x: number, y: number) => y * W + x;
    const q = [from];
    prev.set(id(from.x, from.y), -1);
    while (q.length) {
      const c = q.shift()!;
      if (goal(c.x, c.y) || (beside && c.x === to.x && c.y === to.y)) {
        const out: Pt[] = [];
        let k = id(c.x, c.y);
        while (k !== -1) { out.unshift({ x: k % W, y: Math.floor(k / W) }); k = prev.get(k)!; }
        return out.slice(1);
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = c.x + dx, ny = c.y + dy;
        if (!this.free(nx, ny) && !(beside && nx === to.x && ny === to.y)) continue;
        if (prev.has(id(nx, ny))) continue;
        prev.set(id(nx, ny), id(c.x, c.y));
        q.push({ x: nx, y: ny });
      }
    }
    return [];
  }

  walkTo(x: number, y: number, beside: boolean) {
    const from = this.tileOf(this.player);
    let path = this.findPath(from, { x, y }, beside);
    if (beside && path.length && path[path.length - 1].x === x && path[path.length - 1].y === y) path = path.slice(0, -1);
    this.playerPath = path;
    this.marker.clear();
    const end = path[path.length - 1];
    if (end) this.marker.lineStyle(2, 0xfff6e6, 0.9).strokeRect(end.x * T + 3, end.y * T + 3, T - 6, T - 6);
    if (!path.length) this.arrived();
  }

  /** Fires when the farmer reaches whatever they were walking to. */
  arrived() {
    if (this.talkTarget) {
      const t = this.talkTarget;
      // Marigold sells first and chats second when she is at her stall on the farm,
      // not when she is in Hollow Square for the Flower Festival.
      if (t !== 'bramble' && t.key === 'marigold' && this.where === 'farm') { this.talkTarget = null; openStall(); return; }
      this.openTalk(t);
      return;
    }
    this.arrivedAt();
  }

  hasTarget(): boolean { return !!this.talkTarget; }

  /** Moves a sprite along its path; returns true while still walking. */
  step(s: Phaser.GameObjects.Sprite, path: Pt[], speed: number, dt: number, key: string, setDir: (d: Dir) => void) {
    if (!path.length) return false;
    const n = path[0];
    const tx = n.x * T + 16, ty = n.y * T + 28;
    const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy);
    const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    setDir(d);
    if (s.anims.currentAnim?.key !== `${key}-${d}` || !s.anims.isPlaying) s.play(`${key}-${d}`);
    const move = speed * dt;
    if (dist <= move) { s.setPosition(tx, ty); path.shift(); }
    else s.setPosition(s.x + (dx / dist) * move, s.y + (dy / dist) * move);
    return true;
  }

  stand(s: Phaser.GameObjects.Sprite, d: Dir) {
    s.stop();
    s.setFrame(DIRS.indexOf(d) * 4 + 1);
  }

  /** The farmer's bag rides exactly where the farmer rides. */
  syncPack(walking: boolean) {
    if (!this.playerPack || !this.packKey) return;
    const p = this.playerPack;
    p.setPosition(this.player.x, this.player.y);
    p.setDisplayOrigin(16, this.player.displayOriginY);
    if (walking) {
      const key = `${this.packKey}-${this.playerDir}`;
      if (p.anims.currentAnim?.key !== key || !p.anims.isPlaying) p.play(key);
    } else {
      p.stop();
      p.setFrame(DIRS.indexOf(this.playerDir) * 4 + 1);
    }
  }

  /** One frame of the farmer, the clock and the townsfolk. Returns false when the scene is busy or paused. */
  tick(time: number, delta: number): boolean {
    const dt = delta / 1000;
    if (this.busy) return false;
    if (this.talking || document.activeElement?.id === 'said' || anyPanelOpen() || G.locked) {
      this.depthSort(); this.syncPack(false); this.updateLabels(time); return false;
    }
    this.tickClock(delta);
    if (this.busy) return false;
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.ONE)) selectTool('hoe');
    else if (Phaser.Input.Keyboard.JustDown(k.TWO)) selectTool('can');
    else if (Phaser.Input.Keyboard.JustDown(k.THREE)) selectTool('seeds');
    else if (Phaser.Input.Keyboard.JustDown(k.FOUR)) selectTool('hand');
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) || Phaser.Input.Keyboard.JustDown(k.ENTER) || Phaser.Input.Keyboard.JustDown(k.E)) {
      const me = this.tileOf(this.player);
      const off: Record<Dir, Pt> = { left: { x: -1, y: 0 }, right: { x: 1, y: 0 }, up: { x: 0, y: -1 }, down: { x: 0, y: 1 } };
      const ax = me.x + off[this.playerDir].x, ay = me.y + off[this.playerDir].y;
      const ahead = this.people.find((p) => { const t = this.tileOf(p.sprite); return t.x === ax && t.y === ay; });
      if (ahead) { this.clearTargets(); this.talkTarget = ahead; this.arrived(); return false; }
      if (this.interactAhead(ax, ay)) return false;
    }
    const kd: [number, number] | null = (k.LEFT.isDown || k.A.isDown) ? [-1, 0] : (k.RIGHT.isDown || k.D.isDown) ? [1, 0]
      : (k.UP.isDown || k.W.isDown) ? [0, -1] : (k.DOWN.isDown || k.S.isDown) ? [0, 1] : null;
    if (kd && !this.playerPath.length) {
      const t = this.tileOf(this.player);
      const d: Dir = kd[0] < 0 ? 'left' : kd[0] > 0 ? 'right' : kd[1] < 0 ? 'up' : 'down';
      this.playerDir = d;
      this.clearTargets();
      if (this.free(t.x + kd[0], t.y + kd[1])) { this.playerPath = [{ x: t.x + kd[0], y: t.y + kd[1] }]; this.marker.clear(); }
      else this.stand(this.player, d);
    }
    const speed = G.save.energy < TIRED_BELOW ? 58 : 92;
    const walking = this.step(this.player, this.playerPath, speed, dt, farmerKey(), (d) => { this.playerDir = d; });
    if (!walking) {
      if (this.player.anims.isPlaying) this.stand(this.player, this.playerDir);
      this.marker.clear();
      if (this.hasTarget()) this.arrived();
    }
    this.player.setDisplayOrigin(16, walking ? 48 + Math.abs(Math.sin(time / 90)) : 48);
    this.syncPack(walking);
    const here = this.tileOf(this.player);
    if (here.x !== this.lastTile.x || here.y !== this.lastTile.y) {
      this.lastTile = here;
      if (this.onTile(here)) return false;
    }
    if (time - this.lastSync > 400) this.syncPeople(false);
    for (const p of this.people) this.movePerson(p, dt);
    this.people = this.people.filter((p) => p.sprite.active);
    this.updateLabels(time);
    this.depthSort();
    return true;
  }

  depthSort() {
    this.player.setDepth(this.player.y);
    if (this.playerPack) this.playerPack.setDepth(this.player.depth + 1);
    for (const p of this.people) p.sprite.setDepth(p.sprite.y);
  }

  tickClock(delta: number) {
    const s = G.save;
    s.minutes += delta * GAME_MIN_PER_MS;
    if (s.minutes >= DAY_END) { this.passOut(); return; }
    const el = document.getElementById('clock')!;
    const text = clockLabel();
    if (el.textContent !== text) el.textContent = text;
    // Evening falls from 6pm, full night by 10pm.
    const dark = Phaser.Math.Clamp((s.minutes - 18 * 60) / (4 * 60), 0, 1) * 0.55;
    this.night.setFillStyle(0x1a1840, dark);
    this.onDark(dark);
    this.drawSky(delta / 1000, dark);
  }

  onDark(_dark: number) { /* the farm puts Bramble to sleep */ }

  /** The day's weather and the season, drawn over the map: rain, snow, petals, leaves, fireflies. */
  drawSky(dt: number, dark: number) {
    const s = G.save;
    const w = s.weather ?? 'sunny';
    const wet = w === 'rain' || w === 'storm';
    const [tc, ta] = w === 'storm' ? [0x3a4456, 0.3] : w === 'rain' ? [0x4a5466, 0.2] : w === 'snow' ? [0xdde6ff, 0.14]
      : w === 'cloudy' ? [0x8a90a0, 0.1] : s.season === 1 ? [0xffe08a, 0.06] : s.season === 2 ? [0xd9822b, 0.08] : s.season === 3 ? [0xc8d8ff, 0.1] : [0xffffff, 0];
    if (w === 'storm' && this.time.now >= this.flashUntil && Math.random() < 0.003) this.flashUntil = this.time.now + 90;
    if (w === 'storm' && this.time.now < this.flashUntil) this.tint.setFillStyle(0xffffff, 0.5);
    else this.tint.setFillStyle(tc, ta);
    const g = this.sky;
    g.clear();
    const kind = wet ? 'rain' : w === 'snow' ? 'snow' : s.season === 0 ? 'petal' : s.season === 2 ? 'leaf' : s.season === 1 && dark > 0.2 ? 'firefly' : '';
    if (!kind) return;
    const n = kind === 'rain' ? (w === 'storm' ? 120 : 80) : kind === 'snow' ? 70 : kind === 'firefly' ? 18 : 14;
    const v = this.cameras.main.worldView;
    for (let i = 0; i < n; i++) {
      const m = this.motes[i];
      m.d += dt * 2;
      if (kind === 'rain') { m.y += dt * m.v * (w === 'storm' ? 2.4 : 1.8); m.x += dt * (w === 'storm' ? 0.25 : 0.08); }
      else if (kind === 'snow') { m.y += dt * m.v * 0.12; m.x += Math.sin(m.d) * dt * 0.02; }
      else if (kind === 'firefly') { m.x += Math.sin(m.d) * dt * 0.02; m.y += Math.cos(m.d * 0.7) * dt * 0.02; }
      else { m.y += dt * m.v * 0.08; m.x += dt * 0.04 + Math.sin(m.d) * dt * 0.02; }
      m.x = (m.x + 1) % 1; m.y = (m.y + 1) % 1;
      const x = v.x + m.x * v.width, y = v.y + m.y * v.height;
      if (kind === 'rain') g.lineStyle(1, 0xc8d8ff, 0.55).lineBetween(x, y, x - 2, y - 9);
      else if (kind === 'snow') g.fillStyle(0xffffff, 0.9).fillRect(x, y, 2, 2);
      else if (kind === 'firefly') g.fillStyle(0xfff08a, 0.5 + 0.5 * Math.sin(m.d * 3)).fillRect(x, y, 2, 2);
      else g.fillStyle(kind === 'petal' ? 0xf7a8c4 : (i % 2 ? 0xd9822b : 0xc0502a), 0.85).fillRect(x, y, 3, 2);
    }
  }

  passOut() {
    if (this.busy) return;
    this.busy = true;
    if (this.talking) this.closeTalk(true);
    closePanels();
    this.playerPath = [];
    fade(true);
    window.setTimeout(() => {
      sleepNight(true);
      this.scene.start('house');
      fade(false);
    }, 800);
  }

  /** Leave for another scene with the fade the farmhouse door uses. */
  goTo(scene: 'farm' | 'town' | 'ranch' | 'house', at: Pt) {
    if (this.busy) return;
    this.busy = true;
    if (this.talking) this.closeTalk(true);
    this.playerPath = [];
    fade(true);
    window.setTimeout(() => {
      G.save.player = { x: at.x, y: at.y, scene };
      void saveGame();
      this.scene.start(scene);
      fade(false);
    }, 650);
  }

  // ---- The townsfolk on their schedules ----

  /** The tile where someone enters or leaves this scene, given where they come from or go. */
  gateFor(other: 'farm' | 'town' | 'ranch' | 'home' | 'house', who: string): Pt {
    let dest: 'farm' | 'town' | 'ranch' | 'home' | 'house' = other;
    if (dest === 'house') {
      if (this.where === 'farm') return { x: 5, y: 6 };
      dest = 'farm';
    }
    if (dest === 'home') {
      dest = homeScene(who);
      if (dest === this.where) return BUILDING[homeOf(who)].front;
    }
    const g = this.gates();
    const east = SCENE_ORDER.indexOf(dest as 'farm') > SCENE_ORDER.indexOf(this.where);
    return (east ? g.east : g.west) ?? g.east ?? g.west!;
  }

  /** A free tile at or near a spot, not already someone else's goal. */
  spotTile(name: string, who: string): Pt {
    const sp = SPOTS[name];
    const taken = new Set(this.people.filter((p) => p.key !== who && !p.leaving).map((p) => `${p.goal.x},${p.goal.y}`));
    for (let r = 0; r < 4; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
        const x = sp.x + dx, y = sp.y + dy;
        if (this.free(x, y) && !taken.has(`${x},${y}`)) return { x, y };
      }
    return { x: sp.x, y: sp.y };
  }

  /** Bring the scene's people in line with the clock: who arrives, who leaves, who moves on. */
  syncPeople(initial: boolean) {
    this.lastSync = this.time.now;
    const s = G.save;
    for (const key of PEOPLE) {
      const w = whereIs(key, s.minutes, s.day, s.season, s.year, s.steady ?? '', s.weather ?? '', s.spouse ?? '')!;
      const here = w.scene === this.where;
      let p = this.people.find((q) => q.key === key);
      if (here && (!p || p.leaving)) {
        if (p) { p.leaving = false; } else {
          // Arriving: at the spot when the scene opens, otherwise in through a gate or their door.
          const before = whereIs(key, s.minutes - 30, s.day, s.season, s.year, s.steady ?? '', s.weather ?? '', s.spouse ?? '')!;
          const start = initial ? this.spotTile(w.at, key) : this.gateFor(before.scene, key);
          p = this.spawn(key, start);
        }
        p.at = '';
      }
      if (!p) continue;
      if (here && p.at !== w.at) {
        p.at = w.at;
        p.goal = this.spotTile(w.at, key);
        if (!p.held) p.path = this.findPath(this.tileOf(p.sprite), p.goal, false);
      } else if (!here && !p.leaving) {
        p.leaving = true;
        p.at = '';
        p.goal = this.gateFor(w.scene, key);
        if (initial) { this.despawn(p); continue; }
        if (!p.held) p.path = this.findPath(this.tileOf(p.sprite), p.goal, false);
      }
    }
  }

  spawn(key: string, at: Pt): Person {
    const sprite = this.add.sprite(at.x * T + 16, at.y * T + 28, key, 1).setOrigin(0.5, 1);
    sprite.setInteractive({ useHandCursor: true });
    const label = this.add.text(sprite.x, sprite.y - 50, NAMES[key] ?? key, {
      fontFamily: '"Pixelify Sans", monospace', fontSize: '11px', color: '#fff6e6',
      backgroundColor: 'rgba(74,40,38,0.82)', padding: { x: 3, y: 1 }, resolution: 3,
    }).setOrigin(0.5, 1).setDepth(8000).setVisible(false);
    const p: Person = { key, name: NAMES[key] ?? key, sprite, label, path: [], dir: 'down', at: '', goal: at, leaving: false, held: false, shownUntil: 0 };
    this.people.push(p);
    return p;
  }

  despawn(p: Person) {
    p.sprite.destroy();
    p.label.destroy();
    if (this.chatWith === p) this.closeTalk();
  }

  movePerson(p: Person, dt: number) {
    if (p.held) return;
    if (this.step(p.sprite, p.path, 46, dt, p.key, (d) => { p.dir = d; })) return;
    if (p.sprite.anims.isPlaying) this.stand(p.sprite, p.dir);
    const t = this.tileOf(p.sprite);
    if (p.leaving && t.x === p.goal.x && t.y === p.goal.y) { this.despawn(p); return; }
    // Blocked or knocked off course: try again for the goal.
    if ((t.x !== p.goal.x || t.y !== p.goal.y) && Math.random() < 0.02) p.path = this.findPath(t, p.goal, false);
    // Standing still, they look about now and then.
    if (!p.path.length && Math.random() < dt * 0.15) { p.dir = DIRS[Math.floor(Math.random() * 4)]; this.stand(p.sprite, p.dir); }
  }

  /** Names show when the farmer is within 2 tiles, or for a moment after a tap. */
  updateLabels(time: number) {
    const me = this.tileOf(this.player);
    for (const p of this.people) {
      const t = this.tileOf(p.sprite);
      const near = Math.abs(t.x - me.x) <= 2 && Math.abs(t.y - me.y) <= 2;
      p.label.setVisible(near || time < p.shownUntil || this.chatWith === p);
      p.label.setPosition(Math.round(p.sprite.x), Math.round(p.sprite.y - 50));
    }
  }

  /** A tap on a person: show their name, walk over, and talk. */
  tapPerson(p: Person) {
    this.clearTargets();
    p.shownUntil = this.time.now + 3000;
    this.talkTarget = p;
    const t = this.tileOf(p.sprite);
    this.walkTo(t.x, t.y, true);
  }

  // ---- Talking ----

  openTalk(who: Person | 'bramble') {
    this.talkTarget = null;
    this.talking = true;
    const box = document.getElementById('talk')!;
    const img = box.querySelector('img')!;
    const form = document.getElementById('say')!;
    const line = box.querySelector('.line')!;
    if (who === 'bramble') {
      this.chatWith = null;
      img.src = 'assets/sprites/bramble.png';
      img.style.objectFit = 'none';
      img.style.objectPosition = '-64px -64px';
      img.style.width = img.style.height = '32px';
      img.style.transform = 'scale(3)';
      img.style.margin = '32px';
      box.querySelector('.who')!.textContent = 'Bramble';
      box.querySelector('.hearts')!.textContent = '';
      line.textContent = Phaser.Utils.Array.GetRandom(BRAMBLE_LINES);
      line.classList.remove('waiting');
      form.classList.add('hidden'); // foxes don't chat
      this.updateProposeBtn();
    } else {
      this.chatWith = who;
      img.removeAttribute('style');
      img.src = `assets/portraits/${who.key}_neutral.png`;
      box.querySelector('.who')!.textContent = who.name;
      form.classList.remove('hidden');
      this.drawHearts(who.key);
      this.updateProposeBtn(who.key);
      // They stop, turn to face you, and wait while you talk.
      who.held = true;
      who.path = [];
      const dx = this.player.x - who.sprite.x, dy = this.player.y - who.sprite.y;
      who.dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.stand(who.sprite, who.dir);
      const back: Dir = who.dir === 'left' ? 'right' : who.dir === 'right' ? 'left' : who.dir === 'up' ? 'down' : 'up';
      this.playerDir = back;
      this.stand(this.player, back);
      // The first chat each day counts for a little, including days a heart scene plays.
      if (talkedTo(G.save, who.key) > 0) this.heartUp(who);
      const scene = sceneFor(G.save, who.key, who.at);
      box.classList.add('open');
      if (scene) { this.startScene(who, scene); return; }
      void this.ask(who, '');
    }
    box.classList.add('open');
  }

  /** Show the Propose button only for the farmer's steady partner before engagement or marriage. */
  updateProposeBtn(key?: string) {
    const btn = document.getElementById('proposeBtn');
    if (!btn) return;
    const show = !!key && G.save.steady === key && !G.save.spouse && !G.save.engaged;
    btn.classList.toggle('hidden', !show);
  }

  /** Offer the silver band to the person you are going steady with. */
  async proposeTo(target: TalkTarget) {
    const who = this.people.find((p) => p.key === target.key);
    const r = propose(G.save, target.key);
    if (!r.ok) { toast(r.msg); return; }
    this.updateProposeBtn();
    document.getElementById('talk')!.classList.add('open');
    this.talking = true;
    play('kiss');
    if (who) this.fxHearts(who.sprite.x, who.sprite.y - 44, 8);
    toast(r.msg);
    refreshHud();
    void saveGame();
    await this.ask(target, '', 'ring');
  }

  /** The row of hearts under a name: filled for each whole heart. */
  drawHearts(key: string) {
    const el = document.querySelector('#talk .hearts')!;
    const h = heartsOf(G.save, key);
    el.textContent = '♥'.repeat(h) + '♡'.repeat(10 - h);
    el.classList.toggle('steady', G.save.steady === key || G.save.spouse === key);
  }

  /** A heart level up: a floating heart over them, a sound, and a word. */
  heartUp(who: Person) {
    this.drawHearts(who.key);
    this.fxHearts(who.sprite.x, who.sprite.y - 44, 3);
    play('heart');
    toast(`${who.name}: ${heartsOf(G.save, who.key)} hearts.`);
  }

  /** Give something from the bag. Code decides the points; the AI reacts in voice. */
  async gift(target: TalkTarget, item: string) {
    if (item === 'ring') { await this.proposeTo(target); return; }
    const who = this.people.find((p) => p.key === target.key);
    const r = giveGift(G.save, target.key, item);
    if (!r.ok) { toast(r.msg ?? 'Not now.'); return; }
    document.getElementById('talk')!.classList.add('open');
    this.talking = true;
    if (r.taste === 'loved' || r.taste === 'liked') {
      if (who) this.fxHearts(who.sprite.x, who.sprite.y - 44, r.taste === 'loved' ? 4 : 2);
      play('heart');
    }
    if (r.gained && r.gained > 0 && who) this.heartUp(who);
    this.drawHearts(target.key);
    void saveGame();
    await this.ask(target, '', item, r.birthday === true);
  }

  // ---- Heart scenes ----

  inScene = false;
  private heartScene: { who: Person; lines: SceneLine[]; i: number; base: Scene; choosing: boolean; declined?: boolean } | null = null;

  startScene(who: Person, scene: Scene) {
    this.inScene = true;
    this.heartScene = { who, lines: scene.lines, i: 0, base: scene, choosing: false };
    document.getElementById('say')!.classList.add('hidden');
    document.getElementById('sceneBar')!.classList.remove('hidden');
    this.showSceneLine();
  }

  private showSceneLine() {
    const sc = this.heartScene!;
    const [speaker, mood, text] = sc.lines[sc.i];
    const box = document.getElementById('talk')!;
    const name = G.save.profile?.name ?? 'Farmer';
    const said = text.replace(/\{name\}/g, name);
    box.querySelector('.line')!.textContent = speaker === 'you' ? `You: ${said}` : said;
    box.querySelector('.line')!.classList.remove('waiting');
    if (speaker !== 'you') box.querySelector('img')!.src = `assets/portraits/${speaker}_${mood || 'neutral'}.png`;
    const last = sc.i === sc.lines.length - 1;
    const asking = last && sc.base.steady && !sc.choosing;
    document.getElementById('sceneNext')!.classList.toggle('hidden', !!asking);
    document.getElementById('sceneYes')!.classList.toggle('hidden', !asking);
    document.getElementById('sceneNo')!.classList.toggle('hidden', !asking);
    (document.getElementById('sceneNext') as HTMLButtonElement).textContent = last ? 'Done' : 'Next';
  }

  sceneStep() {
    const sc = this.heartScene;
    if (!sc) return;
    if (sc.i < sc.lines.length - 1) { sc.i++; this.showSceneLine(); return; }
    this.endScene();
  }

  sceneChoose(yes: boolean) {
    const sc = this.heartScene;
    if (!sc || !sc.base.steady) return;
    sc.choosing = true;
    sc.declined = !yes;
    sc.lines = (yes ? sc.base.yes : sc.base.no) ?? [];
    sc.i = 0;
    if (yes) {
      G.save.steady = sc.who.key;
      if (G.save.steadyDeclined) delete G.save.steadyDeclined[sc.who.key];
      this.drawHearts(sc.who.key);
    } else {
      G.save.steadyDeclined = { ...(G.save.steadyDeclined ?? {}), [sc.who.key]: dayIndex(G.save) };
    }
    if (!sc.lines.length) { this.endScene(); return; }
    this.showSceneLine();
    if (yes) window.setTimeout(() => this.kiss(sc.who), 900);
  }

  /** The first kiss: shown simply. A heart, a soft fade, and that is all. */
  kiss(who: Person) {
    const k = document.getElementById('kiss')!;
    (k.querySelector('.a') as HTMLImageElement).src = `assets/portraits/${who.key}_shy.png`;
    k.classList.add('on');
    play('kiss');
    this.fxHearts(who.sprite.x, who.sprite.y - 44, 8);
    window.setTimeout(() => k.classList.remove('on'), 2600);
  }

  private endScene() {
    const sc = this.heartScene!;
    // Saying "Not now" leaves the steady scene available again after a week.
    if (!sc.declined) G.save.scenesSeen = [...new Set([...(G.save.scenesSeen ?? []), sc.base.id])];
    this.inScene = false;
    this.heartScene = null;
    document.getElementById('sceneBar')!.classList.add('hidden');
    document.getElementById('say')!.classList.remove('hidden');
    this.updateProposeBtn(sc.who.key);
    void saveGame();
    void this.ask(sc.who, '');
  }

  // ---- Little effects ----

  private fxTex(key: string, draw: (c: CanvasRenderingContext2D) => void, w: number, h: number) {
    if (this.textures.exists(key)) return;
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    draw(cv.getContext('2d')!);
    this.textures.addCanvas(key, cv);
  }

  fxHearts(x: number, y: number, n: number) {
    this.fxTex('fxHeart', (c) => {
      const px = (a: number, b: number, w: number, h: number, col: string) => { c.fillStyle = col; c.fillRect(a, b, w, h); };
      px(1, 0, 2, 1, '#4a2826'); px(5, 0, 2, 1, '#4a2826'); px(0, 1, 8, 3, '#4a2826'); px(1, 4, 6, 1, '#4a2826'); px(2, 5, 4, 1, '#4a2826'); px(3, 6, 2, 1, '#4a2826');
      px(1, 1, 2, 2, '#f26b9d'); px(5, 1, 2, 2, '#f26b9d'); px(1, 2, 6, 2, '#f26b9d'); px(2, 4, 4, 1, '#f26b9d'); px(3, 5, 2, 1, '#f26b9d'); px(2, 1, 1, 1, '#f7a8c4');
    }, 8, 7);
    for (let i = 0; i < n; i++) {
      const h = this.add.image(x + (Math.random() * 24 - 12), y, 'fxHeart').setDepth(9500).setScale(1.5);
      this.tweens.add({ targets: h, y: y - 30 - Math.random() * 20, alpha: 0, duration: 900 + Math.random() * 500, delay: i * 90, onComplete: () => h.destroy() });
    }
  }

  fxSparkle(x: number, y: number) {
    this.fxTex('fxSpark', (c) => { c.fillStyle = '#fff6b0'; c.fillRect(2, 0, 1, 5); c.fillRect(0, 2, 5, 1); c.fillStyle = '#ffffff'; c.fillRect(2, 2, 1, 1); }, 5, 5);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const s = this.add.image(x, y, 'fxSpark').setDepth(9500).setScale(1.5);
      this.tweens.add({ targets: s, x: x + Math.cos(a) * 18, y: y + Math.sin(a) * 14 - 8, alpha: 0, duration: 600, onComplete: () => s.destroy() });
    }
  }

  fxDrops(x: number, y: number) {
    this.fxTex('fxDrop', (c) => { c.fillStyle = '#4fa8d0'; c.fillRect(1, 0, 1, 1); c.fillRect(0, 1, 3, 2); c.fillStyle = '#bfe9f7'; c.fillRect(0, 1, 1, 1); }, 3, 3);
    for (let i = 0; i < 7; i++) {
      const d = this.add.image(x + Math.random() * 16 - 8, y - 14, 'fxDrop').setDepth(9500).setScale(1.5);
      this.tweens.add({ targets: d, y: y + 4 + Math.random() * 6, alpha: 0.2, duration: 380 + Math.random() * 200, delay: i * 40, onComplete: () => d.destroy() });
    }
  }

  fxDust(x: number, y: number) {
    this.fxTex('fxDust', (c) => { c.fillStyle = '#c99f6a'; c.fillRect(0, 0, 3, 3); c.fillStyle = '#e2bd86'; c.fillRect(1, 0, 1, 1); }, 3, 3);
    for (let i = 0; i < 6; i++) {
      const d = this.add.image(x, y, 'fxDust').setDepth(9500).setScale(1.5);
      this.tweens.add({ targets: d, x: x + Math.random() * 28 - 14, y: y - 6 - Math.random() * 10, alpha: 0, duration: 450, onComplete: () => d.destroy() });
    }
  }

  /** One exchange with the server: greet them when `said` is empty, otherwise say it. */
  async ask(who: TalkTarget, said: string, gift?: string, birthday = false) {
    const box = document.getElementById('talk')!;
    const line = box.querySelector('.line')!;
    const img = box.querySelector('img')!;
    this.waiting = true;
    line.textContent = said ? `You: ${said}` : '...';
    line.classList.add('waiting');
    const history = this.memory[who.key] ?? [];
    const s = G.save;
    let reply = { line: Phaser.Utils.Array.GetRandom(OFFLINE_LINES) as string, mood: 'neutral' };
    try {
      const res = await fetch('api/talk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          who: who.key, said, history,
          context: {
            time: clockLabel().replace(/^\S+ \d+\s+/, ''), season: SEASONS[s.season], day: s.day, year: s.year, minutes: Math.floor(s.minutes),
            hearts: heartsOf(s, who.key), steady: s.steady === who.key, spouse: s.spouse === who.key, engaged: s.engaged === who.key,
            childName: s.child?.name ?? '', weather: s.weather ?? '', gift, birthday: birthday || (gift ? isBirthday(s, who.key) : false),
          },
        }),
      });
      if (res.ok) reply = await res.json();
    } catch { /* offline: a written line it is */ }
    this.waiting = false;
    if (this.chatWith?.key !== who.key) return; // they closed the chat while we waited
    line.classList.remove('waiting');
    line.textContent = reply.line;
    img.src = `assets/portraits/${who.key}_${reply.mood || 'neutral'}.png`;
    const mem = [...history];
    if (said) mem.push({ from: 'player', text: said });
    if (gift) mem.push({ from: 'player', text: gift === 'ring' ? '(proposed with a silver band)' : `(gave a gift: ${gift.replace('_', ' ')})` });
    mem.push({ from: who.key, text: reply.line });
    this.memory[who.key] = mem.slice(-8);
    // The memory lives in the save, so it follows the farm code to any device.
    G.save.chatMemory = this.memory;
    void saveGame();
  }

  closeTalk(force = false) {
    if (this.inScene && !force) return; // a scene finishes before the box closes unless passing out
    if (this.inScene) {
      this.inScene = false;
      this.heartScene = null;
      document.getElementById('sceneBar')!.classList.add('hidden');
      document.getElementById('say')!.classList.remove('hidden');
    }
    this.talking = false;
    const who = this.chatWith;
    this.chatWith = null;
    this.updateProposeBtn();
    if (who) {
      who.held = false;
      if (who.sprite.active) who.path = this.findPath(this.tileOf(who.sprite), who.goal, false);
    }
    (document.getElementById('said') as HTMLInputElement).blur();
    document.getElementById('talk')!.classList.remove('open');
  }
}

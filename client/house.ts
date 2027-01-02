// Inside Hazel's farmhouse: one cosy room at first, and once Fennick builds
// the extension, a full home with a kitchen stove, a nursery cradle, and room
// for a spouse and baby. The clock keeps running indoors, and staying up past
// 2am still ends with the farmer waking in bed, a little poorer.
import Phaser from 'phaser';
import { T, INTERIOR, INTERIOR_BIG, drawInterior, drawInteriorBig, drawBaby } from './world';
import { G, saveGame, sleepNight, farmerKey, farmerPack, GAME_MIN_PER_MS, clockLabel } from './state';
import { askSleep, showSummary, fade, anyPanelOpen, refreshHud, openKitchen, checkFamilyEvents, toast, closePanels } from './ui';
import { DAY_END, SEASONS } from '../shared/rules.js';
import { cuddleChild } from '../shared/family.js';
import { whereIs } from '../shared/schedules.js';
import { heartsOf, talkedTo, giveGift, isBirthday } from '../shared/hearts.js';
import { play } from './sound';
import { NAMES, wireTalkDom, setActiveTalkHost, clearActiveTalkHost, type TalkHost, type TalkTarget } from './walker';

type Dir = 'down' | 'left' | 'right' | 'up';
const DIRS: Dir[] = ['down', 'left', 'right', 'up'];
type Rect = { x: number; y: number; w: number; h: number };
type TargetKind = 'bed' | 'stove' | 'cradle' | 'spouse' | null;

const inRect = (x: number, y: number, r: Rect) =>
  x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;

const SPOUSE_OFFLINE = [
  'Morning, love. The kettle is just about ready.',
  'Good to have you under the same roof.',
  'Long day on the farm? Sit by the fire a minute.',
];

export class House extends Phaser.Scene implements TalkHost {
  cols = INTERIOR.cols;
  rows = INTERIOR.rows;
  big = false;
  player!: Phaser.GameObjects.Sprite;
  playerPack?: Phaser.GameObjects.Sprite;
  packKey = '';
  playerPath: { x: number; y: number }[] = [];
  playerDir: Dir = 'up';
  keys!: Record<string, Phaser.Input.Keyboard.Key>;
  blocked: boolean[][] = [];
  busy = false;
  pendingTarget: TargetKind = null;
  lastTile = { x: -1, y: -1 };

  spouseSprite?: Phaser.GameObjects.Sprite;
  spouseLabel?: Phaser.GameObjects.Text;
  spouseTile: { x: number; y: number } | null = null;
  lastSpouseCheck = -1e9;

  talking = false;
  chatWith: TalkTarget | null = null;
  waiting = false;
  inScene = false;

  constructor() { super('house'); }

  room() { return this.big ? INTERIOR_BIG : INTERIOR; }

  create() {
    (window as unknown as { hhHouse: House }).hhHouse = this; // handy for testing in the browser
    // Like the farm, this scene object is reused on every visit.
    this.big = !!G.save.buildings?.house2;
    const room = this.room();
    this.cols = room.cols;
    this.rows = room.rows;
    this.busy = false;
    this.playerPath = [];
    this.pendingTarget = null;
    this.lastTile = { x: -1, y: -1 };
    this.spouseSprite = undefined;
    this.spouseLabel = undefined;
    this.spouseTile = null;
    this.lastSpouseCheck = -1e9;
    this.talking = false;
    this.chatWith = null;
    this.waiting = false;
    this.inScene = false;

    document.body.classList.add('indoors');
    document.getElementById('where')!.textContent = this.big ? 'The Farmhouse' : "Hazel's Farmhouse";
    this.blocked = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));
    for (let x = 0; x < this.cols; x++) this.blocked[0][x] = true; // the top wall
    const solids: Rect[] = [room.bed, room.table, room.fireplace, room.plant];
    if (this.big) solids.push(INTERIOR_BIG.stove, INTERIOR_BIG.counter, INTERIOR_BIG.cradle);
    for (const r of solids)
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) this.blocked[y][x] = true;

    const texKey = this.big ? 'interiorBig' : 'interior';
    if (!this.textures.exists(texKey)) this.textures.addCanvas(texKey, this.big ? drawInteriorBig() : drawInterior());
    this.add.image(0, 0, texKey).setOrigin(0).setDepth(-10);

    // If the family has a baby, tuck them into the nursery cradle.
    if (this.big && G.save.child) {
      if (!this.textures.exists('baby')) this.textures.addCanvas('baby', drawBaby());
      const cx = (INTERIOR_BIG.cradle.x + 1) * T;
      const cy = (INTERIOR_BIG.cradle.y + 1) * T - 6;
      const baby = this.add.image(cx, cy, 'baby').setOrigin(0.5, 0.5).setDepth(cy + 20);
      this.tweens.add({ targets: baby, y: cy - 2, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }

    const saved = G.save.player.scene === 'house' ? G.save.player : room.enter;
    const start = this.free(saved.x, saved.y) ? saved : room.enter;
    G.save.player = { x: start.x, y: start.y, scene: 'house' };
    this.player = this.add.sprite(start.x * T + 16, start.y * T + 28, farmerKey(), 1).setOrigin(0.5, 1);
    this.packKey = farmerPack();
    this.playerPack = this.packKey
      ? this.add.sprite(start.x * T + 16, start.y * T + 28, this.packKey, 1).setOrigin(0.5, 1)
      : undefined;
    this.stand(this.player, 'up');

    this.syncSpouse();

    const cam = this.cameras.main;
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setRoundPixels(true);
    this.fitZoom();
    const onResize = () => this.fitZoom();
    const onCloseTalk = () => { if (this.talking) this.closeTalk(); };
    this.scale.on('resize', onResize);
    document.addEventListener('hh-close-talk', onCloseTalk);
    this.events.once('shutdown', () => {
      this.scale.off('resize', onResize);
      document.removeEventListener('hh-close-talk', onCloseTalk);
      clearActiveTalkHost(this);
    });
    wireTalkDom();
    setActiveTalkHost(this);

    this.keys = this.input.keyboard!.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT,SPACE,ENTER,E', false) as Record<string, Phaser.Input.Keyboard.Key>;
    this.input.on('gameobjectdown', (_p: Phaser.Input.Pointer, obj: Phaser.GameObjects.GameObject) => {
      if (this.talking || this.busy || anyPanelOpen() || G.locked) return;
      if (obj === this.spouseSprite && this.spouseTile) {
        this.pendingTarget = 'spouse';
        this.walkTo(this.spouseTile.x, this.spouseTile.y, true);
      }
    });
    this.input.on('pointerdown', (p2: Phaser.Input.Pointer, over: Phaser.GameObjects.GameObject[]) => {
      if (over.length) return;
      if (this.busy || anyPanelOpen() || G.locked) return;
      if (this.talking) { this.closeTalk(); return; }
      const x = Math.floor(p2.worldX / T), y = Math.floor(p2.worldY / T);
      if (inRect(x, y, room.bed)) { this.pendingTarget = 'bed'; this.walkTo(x, y, true); return; }
      if (this.big && inRect(x, y, INTERIOR_BIG.stove)) { this.pendingTarget = 'stove'; this.walkTo(x, y, true); return; }
      if (this.big && inRect(x, y, INTERIOR_BIG.cradle)) { this.pendingTarget = 'cradle'; this.walkTo(x, y, true); return; }
      if (this.spouseTile && x === this.spouseTile.x && y === this.spouseTile.y) {
        this.pendingTarget = 'spouse';
        this.walkTo(x, y, true);
        return;
      }
      this.pendingTarget = null;
      this.walkTo(x, y, false);
    });

    document.getElementById('clock')!.textContent = clockLabel();
    refreshHud();
    if (G.pendingSummary) {
      const summary = G.pendingSummary;
      G.pendingSummary = null;
      void showSummary(summary).then(() => this.runFamilyCeremony());
    } else {
      this.runFamilyCeremony();
    }
  }

  /** Run a wedding or baby arrival card if one was queued overnight. */
  runFamilyCeremony() {
    if ((G.save.weddingPending && G.save.engaged) || (G.save.babyPending && G.save.spouse && !G.save.child)) {
      checkFamilyEvents(() => this.scene.restart());
    }
  }

  /** Show or hide the farmer's spouse inside the farmhouse according to their schedule. */
  syncSpouse() {
    this.lastSpouseCheck = this.time.now;
    const s = G.save;
    const key = s.spouse;
    const w = key ? whereIs(key, s.minutes, s.day, s.season, s.year, s.steady ?? '', s.weather ?? '', key) : null;
    const here = !!key && w?.scene === 'house';
    if (here && !this.spouseSprite) {
      const spot = this.big ? INTERIOR_BIG.spouseSpot : { x: 6, y: 4 };
      this.spouseTile = { x: spot.x, y: spot.y };
      this.blocked[spot.y][spot.x] = true;
      this.spouseSprite = this.add.sprite(spot.x * T + 16, spot.y * T + 28, key, 1).setOrigin(0.5, 1).setInteractive({ useHandCursor: true });
      this.spouseSprite.setDepth(this.spouseSprite.y);
      this.spouseLabel = this.add.text(this.spouseSprite.x, this.spouseSprite.y - 50, NAMES[key] ?? key, {
        fontFamily: '"Pixelify Sans", monospace', fontSize: '11px', color: '#fff6e6',
        backgroundColor: 'rgba(74,40,38,0.82)', padding: { x: 3, y: 1 }, resolution: 3,
      }).setOrigin(0.5, 1).setDepth(8000).setVisible(false);
    } else if (!here && this.spouseSprite) {
      if (this.talking) this.closeTalk(true);
      if (this.spouseTile) this.blocked[this.spouseTile.y][this.spouseTile.x] = false;
      this.spouseSprite.destroy();
      this.spouseLabel?.destroy();
      this.spouseSprite = undefined;
      this.spouseLabel = undefined;
      this.spouseTile = null;
    }
  }

  fitZoom() {
    const w = this.scale.width, h = this.scale.height;
    const z = Math.max(1, Math.min(4, Math.round((Math.min(w, h * 1.4) / (10 * T)) * 2) / 2));
    const cam = this.cameras.main;
    cam.setZoom(z);
    // A phone screen is taller than the room: keep the room in the middle of a dark
    // surround, instead of pinned to the top left corner over the grass colour.
    const vw = w / z, vh = h / z, rw = this.cols * T, rh = this.rows * T;
    cam.setBounds(Math.min(0, (rw - vw) / 2), Math.min(0, (rh - vh) / 2), Math.max(rw, vw), Math.max(rh, vh));
    cam.setBackgroundColor('#2b1d1c');
  }

  tileOf(s: Phaser.GameObjects.Sprite) { return { x: Math.floor(s.x / T), y: Math.floor((s.y - 4) / T) }; }

  free(x: number, y: number) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows && !this.blocked[y][x]; }

  findPath(from: { x: number; y: number }, to: { x: number; y: number }, beside: boolean) {
    const W = this.cols;
    const goal = (x: number, y: number) => beside ? Math.abs(x - to.x) + Math.abs(y - to.y) === 1 : x === to.x && y === to.y;
    if (!beside && !this.free(to.x, to.y)) return [];
    const prev = new Map<number, number>();
    const id = (x: number, y: number) => y * W + x;
    const q = [from];
    prev.set(id(from.x, from.y), -1);
    while (q.length) {
      const c = q.shift()!;
      if (goal(c.x, c.y) || (beside && c.x === to.x && c.y === to.y)) {
        const out: { x: number; y: number }[] = [];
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
    if (beside && !path.length && this.pendingTarget) this.arrivedTarget();
  }

  arrivedTarget() {
    const target = this.pendingTarget;
    this.pendingTarget = null;
    if (target === 'bed') {
      askSleep(() => this.doSleep());
    } else if (target === 'stove') {
      openKitchen();
    } else if (target === 'cradle') {
      if (!G.save.child) { toast('The cradle is waiting for a little one.'); return; }
      const r = cuddleChild(G.save);
      toast(r.msg);
      if (r.ok) { play('heart'); void saveGame(); }
    } else if (target === 'spouse' && G.save.spouse) {
      this.openSpouseTalk(G.save.spouse);
    }
  }

  // ---- Talking to your spouse indoors ----

  openSpouseTalk(key: string) {
    const name = NAMES[key] ?? key;
    const who: TalkTarget = { key, name };
    this.talking = true;
    this.chatWith = who;
    const box = document.getElementById('talk')!;
    const img = box.querySelector('img')!;
    img.removeAttribute('style');
    img.src = `assets/portraits/${key}_happy.png`;
    box.querySelector('.who')!.textContent = name;
    document.getElementById('say')!.classList.remove('hidden');
    document.getElementById('sceneBar')!.classList.add('hidden');
    document.getElementById('proposeBtn')?.classList.add('hidden');
    this.drawHearts(key);
    if (this.spouseSprite) {
      const dx = this.player.x - this.spouseSprite.x, dy = this.player.y - this.spouseSprite.y;
      const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
      this.stand(this.spouseSprite, d);
      const back: Dir = d === 'left' ? 'right' : d === 'right' ? 'left' : d === 'up' ? 'down' : 'up';
      this.playerDir = back;
      this.stand(this.player, back);
    }
    if (talkedTo(G.save, key) > 0) {
      this.drawHearts(key);
      play('heart');
      toast(`${name}: ${heartsOf(G.save, key)} hearts.`);
    }
    box.classList.add('open');
    void this.ask(who, '');
  }

  drawHearts(key: string) {
    const el = document.querySelector('#talk .hearts')!;
    const h = heartsOf(G.save, key);
    el.textContent = '♥'.repeat(h) + '♡'.repeat(10 - h);
    el.classList.toggle('steady', G.save.steady === key || G.save.spouse === key);
  }

  async gift(who: TalkTarget, item: string) {
    const r = giveGift(G.save, who.key, item);
    if (!r.ok) { toast(r.msg ?? 'Not now.'); return; }
    document.getElementById('talk')!.classList.add('open');
    this.talking = true;
    if (r.taste === 'loved' || r.taste === 'liked') play('heart');
    if (r.gained && r.gained > 0) toast(`${who.name}: ${heartsOf(G.save, who.key)} hearts.`);
    this.drawHearts(who.key);
    void saveGame();
    await this.ask(who, '', item, r.birthday === true);
  }

  async ask(who: TalkTarget, said: string, gift?: string, birthday = false) {
    const box = document.getElementById('talk')!;
    const line = box.querySelector('.line')!;
    const img = box.querySelector('img')!;
    this.waiting = true;
    line.textContent = said ? `You: ${said}` : '...';
    line.classList.add('waiting');
    const memory = G.save.chatMemory ?? {};
    const history = memory[who.key] ?? [];
    const s = G.save;
    let reply = { line: Phaser.Utils.Array.GetRandom(SPOUSE_OFFLINE) as string, mood: 'happy' };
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
    } catch { /* offline fallback above */ }
    this.waiting = false;
    if (this.chatWith?.key !== who.key) return;
    line.classList.remove('waiting');
    line.textContent = reply.line;
    img.src = `assets/portraits/${who.key}_${reply.mood || 'happy'}.png`;
    const mem = [...history];
    if (said) mem.push({ from: 'player', text: said });
    if (gift) mem.push({ from: 'player', text: `(gave a gift: ${gift.replace('_', ' ')})` });
    mem.push({ from: who.key, text: reply.line });
    memory[who.key] = mem.slice(-8);
    G.save.chatMemory = memory;
    void saveGame();
  }

  closeTalk(_force = false) {
    this.talking = false;
    this.chatWith = null;
    (document.getElementById('said') as HTMLInputElement).blur();
    document.getElementById('talk')!.classList.remove('open');
  }

  // ---- Walking & clock ----

  step(s: Phaser.GameObjects.Sprite, path: { x: number; y: number }[], speed: number, dt: number, setDir: (d: Dir) => void) {
    if (!path.length) return false;
    const n = path[0];
    const tx = n.x * T + 16, ty = n.y * T + 28;
    const dx = tx - s.x, dy = ty - s.y, dist = Math.hypot(dx, dy);
    const d: Dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    setDir(d);
    if (s.anims.currentAnim?.key !== `${farmerKey()}-${d}` || !s.anims.isPlaying) s.play(`${farmerKey()}-${d}`);
    const move = speed * dt;
    if (dist <= move) { s.setPosition(tx, ty); path.shift(); }
    else s.setPosition(s.x + (dx / dist) * move, s.y + (dy / dist) * move);
    return true;
  }

  stand(s: Phaser.GameObjects.Sprite, d: Dir) {
    s.stop();
    s.setFrame(DIRS.indexOf(d) * 4 + 1);
  }

  update(time: number, delta: number) {
    const dt = delta / 1000;
    const el = document.getElementById('clock')!;
    const text = clockLabel();
    if (el.textContent !== text) el.textContent = text;
    if (this.spouseSprite && this.spouseLabel) {
      const me = this.tileOf(this.player);
      const near = !!this.spouseTile && Math.abs(this.spouseTile.x - me.x) <= 2 && Math.abs(this.spouseTile.y - me.y) <= 2;
      this.spouseLabel.setVisible(near || this.talking);
    }
    if (this.busy || this.talking || document.activeElement?.id === 'said' || anyPanelOpen() || G.locked) return;
    // The clock runs indoors while playing, and pauses when a panel or chat is open.
    G.save.minutes += delta * GAME_MIN_PER_MS;
    if (G.save.minutes >= DAY_END) { this.passOut(); return; }
    if (time - this.lastSpouseCheck > 500) this.syncSpouse();

    const room = this.room();
    const k = this.keys;
    if (Phaser.Input.Keyboard.JustDown(k.SPACE) || Phaser.Input.Keyboard.JustDown(k.ENTER) || Phaser.Input.Keyboard.JustDown(k.E)) {
      const me = this.tileOf(this.player);
      const neigh = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];
      if (this.spouseTile && neigh.some(([dx, dy]) => me.x + dx === this.spouseTile!.x && me.y + dy === this.spouseTile!.y)) {
        this.pendingTarget = 'spouse'; this.arrivedTarget(); return;
      }
      if (this.big && neigh.some(([dx, dy]) => inRect(me.x + dx, me.y + dy, INTERIOR_BIG.stove))) {
        this.pendingTarget = 'stove'; this.arrivedTarget(); return;
      }
      if (this.big && neigh.some(([dx, dy]) => inRect(me.x + dx, me.y + dy, INTERIOR_BIG.cradle))) {
        this.pendingTarget = 'cradle'; this.arrivedTarget(); return;
      }
      if (neigh.some(([dx, dy]) => inRect(me.x + dx, me.y + dy, room.bed))) {
        this.pendingTarget = 'bed'; this.arrivedTarget(); return;
      }
    }
    const kd: [number, number] | null = (k.LEFT.isDown || k.A.isDown) ? [-1, 0] : (k.RIGHT.isDown || k.D.isDown) ? [1, 0]
      : (k.UP.isDown || k.W.isDown) ? [0, -1] : (k.DOWN.isDown || k.S.isDown) ? [0, 1] : null;
    if (kd && !this.playerPath.length) {
      const t = this.tileOf(this.player);
      const d: Dir = kd[0] < 0 ? 'left' : kd[0] > 0 ? 'right' : kd[1] < 0 ? 'up' : 'down';
      this.playerDir = d;
      this.pendingTarget = null;
      if (this.free(t.x + kd[0], t.y + kd[1])) this.playerPath = [{ x: t.x + kd[0], y: t.y + kd[1] }];
      else this.stand(this.player, d);
    }

    const walking = this.step(this.player, this.playerPath, 92, dt, (d) => { this.playerDir = d; });
    if (!walking) {
      if (this.player.anims.isPlaying) this.stand(this.player, this.playerDir);
      if (this.pendingTarget) this.arrivedTarget();
    }
    this.player.setDepth(this.player.y);
    if (this.playerPack && this.packKey) {
      const pack = this.playerPack;
      pack.setPosition(this.player.x, this.player.y);
      pack.setDepth(this.player.depth + 1);
      if (walking) {
        const key = `${this.packKey}-${this.playerDir}`;
        if (pack.anims.currentAnim?.key !== key || !pack.anims.isPlaying) pack.play(key);
      } else {
        pack.stop();
        pack.setFrame(DIRS.indexOf(this.playerDir) * 4 + 1);
      }
    }

    const here = this.tileOf(this.player);
    if (here.x !== this.lastTile.x || here.y !== this.lastTile.y) {
      this.lastTile = here;
      G.save.player = { x: here.x, y: here.y, scene: 'house' };
      if (inRect(here.x, here.y, room.mat)) { this.exitHouse(); return; }
    }
  }

  wakeByBed() {
    const p = G.save.player;
    this.player.setPosition(p.x * T + 16, p.y * T + 28);
    this.playerDir = 'up';
    this.stand(this.player, 'up');
    this.player.setDepth(this.player.y);
    if (this.playerPack) {
      this.playerPack.setPosition(this.player.x, this.player.y);
      this.playerPack.setDepth(this.player.depth + 1);
      this.playerPack.stop();
      this.playerPack.setFrame(DIRS.indexOf('up') * 4 + 1);
    }
    this.lastTile = { x: p.x, y: p.y };
    this.syncSpouse();
    document.getElementById('clock')!.textContent = clockLabel();
    refreshHud();
  }

  doSleep() {
    if (this.busy) return;
    this.busy = true;
    if (this.talking) this.closeTalk(true);
    closePanels();
    this.playerPath = [];
    fade(true);
    window.setTimeout(() => {
      const summary = sleepNight(false);
      G.pendingSummary = null; // shown right here; the farm must not show it again
      this.wakeByBed();
      fade(false);
      this.busy = false;
      void showSummary(summary).then(() => this.runFamilyCeremony());
    }, 800);
  }

  passOut() {
    if (this.busy) return;
    this.busy = true;
    if (this.talking) this.closeTalk(true);
    closePanels();
    this.playerPath = [];
    fade(true);
    window.setTimeout(() => {
      const summary = sleepNight(true);
      G.pendingSummary = null; // shown right here; the farm must not show it again
      this.wakeByBed();
      fade(false);
      this.busy = false;
      void showSummary(summary).then(() => this.runFamilyCeremony());
    }, 800);
  }

  exitHouse() {
    if (this.busy) return;
    this.busy = true;
    if (this.talking) this.closeTalk(true);
    this.playerPath = [];
    fade(true);
    window.setTimeout(() => {
      G.save.player = { x: 5, y: 6, scene: 'farm' };
      void saveGame();
      this.scene.start('farm');
      fade(false);
    }, 650);
  }
}

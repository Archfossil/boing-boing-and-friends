import Phaser from 'phaser';
import { boing, bigBoing, pop, bonk, splash, swish, whee, note, ding } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { PLAY_LINES, pick } from '../game/characters';
import { W, H, addHomeButton, addBlinking, sparkleBurst, SpeechBubble } from '../game/ui';

// The Playroom: no goals, no levels — a room full of friends to play with.
// Press on any friend (or the beach ball) to pick them up; drag them around and let go to
// place them, or flick to toss them. A quick tap makes them do their own little trick.
// Wherever they land matters: a chair → they sit at the table; the pool → splash, swim;
// the trampoline → boing boing boing; the table or piano top → they stand on it.
// A friend she puts down stays where she put them for STAY_MS (about 2 minutes) — just blinking
// and wiggling — before they go off and play again.
// Left alone, friends play by themselves and with each other:
//   Boing-Boing leapfrogs over friends and loves the trampoline; Kitty Cat follows Boing-Boing;
//   Sushi-cat hands out snacks (to friends at the table first); Mani plays the toy piano;
//   Floyd flies about and carries friends off (and drops them somewhere fun); Taco and Peso
//   dance together on the disco mat; Dumpling lives in the paddling pool and leaps about.
// The furniture can be tapped too: piano (plays a tune, one note per tap), disco mat (lights
// + dancing), pool (splash), trampoline (boing) and table (a snack for someone).
// This scene has its own little physics (no Arcade bodies): every friend is a point at their
// feet with a velocity, landing on one-way "surfaces" (floor, seats, table, piano, pool, trampoline).

// ---------- tunables ----------
const GRAVITY = 1900;
const FLOOR_Y = 652; // where feet touch the floor
const WALL_L = 55;
const WALL_R = W - 55;
const CEIL = 70;
const BOUNCE = 0.4; // how much of a hard landing bounces back up
const SETTLE_SPEED = 420; // landing slower than this = stays put
const THROW_MAX = 1500; // fastest toss
const BUMP_SPEED = 380; // a tossed friend going faster than this bumps friends it hits
const THINK_MIN_MS = 1800; // friends decide what to do next every few seconds
const THINK_MAX_MS = 4200;
const STAY_MS = 120000; // a friend she puts somewhere stays there this long (2 min) before wandering off
const SIT_MS = 9000; // how long a friend stays sitting on a chair (at least)
const SWIM_MS = 6000; // how long a (non-dolphin) friend stays in the pool
const TRAMP_VY = 1050; // trampoline bounce speed
const TRAMP_BOUNCES = 3; // bounces before hopping off
const FLY_SPEED = 280; // Floyd
const FLOYD_CARRY_CHANCE = 0.35; // each time Floyd thinks, chance he picks someone up
const TAP_MOVE = 16; // a press that moves less than this and is short is a "tap"
const TAP_MS = 400;
const GRAB_PAD = 16; // a press this far outside a friend's picture still picks them up
const SAY_CHANCE = 0.4; // how chatty friends are

// ---------- the room ----------
const TABLE = { x: 220, w: 190, h: 95 };
const TABLE_TOP = FLOOR_Y - TABLE.h + 3;
const SEATS_X = [100, 340];
const SEAT_Y = FLOOR_Y - 50;
const PIANO = { x: 530, w: 190, h: 110 };
const PIANO_TOP = FLOOR_Y - PIANO.h + 2;
const POOL = { x: 760, w: 250 };
const POOL_RIM = FLOOR_Y - 60;
const MAT = { x: 990, w: 210 };
const TRAMP = { x: 1175, w: 170 };
const TRAMP_TOP = FLOOR_Y - 54;

// Toy piano keys (rainbow, like Mani's game) and the tunes they play.
const KEY_MIDI = [60, 62, 64, 65, 67, 69, 71, 72];
const KEY_COLORS = [0xff6b6b, 0xffa94d, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xf783ac, 0x20c997];
const TUNES = [
  [0, 0, 4, 4, 5, 5, 4, 3, 3, 2, 2, 1, 1, 0], // Twinkle Twinkle (also what her taps play)
  [2, 1, 0, 1, 2, 2, 2, 1, 1, 1, 2, 4, 4], // Mary Had a Little Lamb
  [2, 1, 0, 2, 1, 0, 0, 0, 1, 1, 2, 1, 0], // Hot Cross Buns
  [2, 2, 3, 4, 4, 3, 2, 1, 0, 0, 1, 2, 2, 1, 1], // Ode to Joy
];
const PIANO_NOTE_MS = 340;
const DANCE_STEPS = 12;
const DANCE_STEP_MS = 460;
const DANCE_TUNE = [72, 67, 64, 67, 69, 67, 64, 60, 62, 64, 67, 72];
const SNACKS = ['cookie', 'pizzaSlice', 'roll', 'cheese']; // Dumpling always gets a shrimp

// Who's in the room. `height` is how tall they're drawn (so real art of any size fits).
const FRIENDS = [
  { key: 'boing', x: 1175, height: 92, speed: 170, side: true }, // lands on the trampoline!
  { key: 'kitty', x: 1060, height: 78, speed: 150, side: true },
  { key: 'dumpling', x: POOL.x, height: 76, speed: 70, side: true },
  { key: 'sushi', x: 340, height: 112, speed: 120, side: false }, // starts on a chair
  { key: 'mani', x: 405, height: 122, speed: 95, side: false },
  { key: 'floyd', x: 640, height: 92, speed: 0, side: true },
  { key: 'taco', x: 930, height: 106, speed: 110, side: false },
  { key: 'peso', x: 1000, height: 100, speed: 110, side: false },
];

type Plan = 'wander' | 'rest' | 'sit' | 'ball' | 'tramp' | 'pool' | 'leapfrog' | 'follow' | 'serve' | 'piano' | 'dance';
// What each friend likes doing when left alone (weights).
const PLANS: Record<string, [Plan, number][]> = {
  boing: [['leapfrog', 35], ['tramp', 25], ['wander', 15], ['ball', 10], ['pool', 5], ['sit', 5], ['rest', 5]],
  kitty: [['follow', 35], ['ball', 20], ['sit', 15], ['wander', 15], ['tramp', 5], ['rest', 10]],
  sushi: [['serve', 55], ['wander', 15], ['sit', 10], ['ball', 5], ['rest', 15]],
  mani: [['piano', 50], ['sit', 15], ['wander', 15], ['ball', 5], ['rest', 15]],
  taco: [['dance', 40], ['wander', 15], ['ball', 10], ['tramp', 10], ['sit', 10], ['rest', 15]],
  peso: [['dance', 35], ['wander', 15], ['ball', 10], ['pool', 5], ['sit', 15], ['rest', 20]],
};

type State = 'ground' | 'air' | 'held' | 'sit' | 'swim' | 'carried' | 'fly' | 'busy';
type Kind = 'floor' | 'table' | 'chair' | 'piano' | 'tramp' | 'pool';
interface Seat { x: number; who?: Body }
interface Surface { kind: Kind; x1: number; x2: number; y: number; seat?: Seat }
interface Point { x: number; y: number }
interface Hold { dx: number; dy: number; downX: number; downY: number; t: number; trail: (Point & { t: number })[] }

interface Body {
  key: string;
  c: Phaser.GameObjects.Container; // positioned at the feet
  img: Phaser.GameObjects.Image; // tweened for squishes, hops and spins
  base: number; // image scale
  w: number;
  h: number;
  side: boolean; // art faces right (flip it to face left)
  speed: number;
  ball: boolean;
  seed: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number; // tumbling while tossed
  thrown: boolean; // tossed by her (bumps into friends)
  state: State;
  surf: Surface;
  gen: number; // bumped whenever what they're doing is interrupted; stale callbacks check it
  face: number;
  walkTo?: number;
  walkT: number;
  flyTo?: () => Point;
  hover: Point;
  onArrive?: () => void;
  nextThink: number;
  stayUntil: number; // she put them here: stay put until then
  until: number;
  busyUntil: number;
  tramp: number;
  seat?: Seat;
  carrying?: Body;
  carriedBy?: Body;
  ptr?: Phaser.Input.Pointer;
  hold: Hold;
  bumpAt: number;
  saidAt: number;
  bubble?: SpeechBubble;
}

const between = Phaser.Math.Between;
const clampX = (x: number) => Phaser.Math.Clamp(x, WALL_L, WALL_R);

function weighted<T>(opts: [T, number][]): T {
  let r = Math.random() * opts.reduce((s, [, w]) => s + w, 0);
  for (const [o, w] of opts) if ((r -= w) < 0) return o;
  return opts[0][0];
}

export class PlayroomScene extends Phaser.Scene {
  private bodies: Body[] = [];
  private friends: Body[] = [];
  private ball!: Body;
  private surfaces: Surface[] = [];
  private floor!: Surface;
  private seats: Seat[] = [];
  private keys: Phaser.GameObjects.Rectangle[] = [];
  private tiles: Phaser.GameObjects.Rectangle[] = [];
  private trampImg!: Phaser.GameObjects.Image;
  private zones: { r: Phaser.Geom.Rectangle; fn: () => void }[] = [];
  private dancing = false;
  private pianoUntil = 0;
  private tuneStep = 0;
  private saidAt = 0;
  private sfxAt: Record<string, number> = {};

  constructor() {
    super('Playroom');
  }

  create(): void {
    this.bodies = [];
    this.friends = [];
    this.surfaces = [];
    this.seats = [];
    this.keys = [];
    this.tiles = [];
    this.zones = [];
    this.dancing = false;
    this.pianoUntil = 0;
    this.tuneStep = 0;
    this.saidAt = 0;
    this.sfxAt = {};
    playMusic('play');

    this.drawRoom();
    this.buildFurniture();

    // Everyone drops into the room.
    FRIENDS.forEach((f, i) => {
      const b = this.makeBody(f.key, f.x, 140 + i * 22, f.height, f.speed, f.side);
      this.friends.push(b);
    });
    this.ball = this.makeBody('toyBall', 628, 260, 58, 0, false, true);
    const floyd = this.friend('floyd')!;
    floyd.y = 220;
    this.takeOff(floyd);

    // Presses are sorted out here (not per object): the friend nearest the finger gets picked
    // up; otherwise it's a tap on whatever furniture is under it.
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.press(p));
    const up = (p: Phaser.Input.Pointer) => {
      const b = this.bodies.find((x) => x.ptr === p);
      if (b) this.release(b, p);
    };
    this.input.on('pointerup', up);
    this.input.on('pointerupoutside', up);
    addHomeButton(this);
  }

  // ======================= the room =======================

  private drawRoom(): void {
    const g = this.add.graphics().setDepth(-10);
    // Wall with polka-dot wallpaper.
    g.fillGradientStyle(0xfff3e0, 0xfff3e0, 0xffe0f0, 0xffe0f0, 1).fillRect(0, 0, W, FLOOR_Y - 28);
    g.fillStyle(0xffc9e0, 0.55);
    for (let row = 0, y = 90; y < FLOOR_Y - 60; y += 64, row++) {
      for (let x = 30 + (row % 2) * 32; x < W; x += 64) g.fillCircle(x, y, 6);
    }
    // A window with a sunny sky.
    g.fillStyle(0xffffff).fillRoundedRect(560, 120, 240, 180, 18);
    g.fillStyle(0x90caf9).fillRoundedRect(572, 132, 216, 156, 12);
    g.fillStyle(0xfff176).fillCircle(740, 175, 24);
    g.fillStyle(0xffffff).fillEllipse(630, 220, 70, 30).fillEllipse(660, 210, 50, 30);
    g.fillStyle(0xffffff).fillRect(676, 132, 8, 156).fillRect(572, 206, 216, 8);
    g.fillStyle(0xff8fc8).fillRect(548, 112, 30, 200).fillRect(782, 112, 30, 200); // curtains
    // A shelf with toy blocks and a teddy-ish bear.
    g.fillStyle(0xbc8a5f).fillRect(960, 250, 230, 14);
    const blocks = [0xff6b6b, 0x4dabf7, 0xffd43b, 0x69db7c];
    blocks.forEach((c, i) => g.fillStyle(c).fillRoundedRect(975 + i * 34, 218, 30, 32, 5));
    g.fillStyle(0xffa94d).fillRoundedRect(992, 186, 30, 32, 5);
    g.fillStyle(0xc49a6c).fillCircle(1150, 228, 22).fillCircle(1150, 200, 16).fillCircle(1138, 188, 7).fillCircle(1162, 188, 7);
    g.fillStyle(0x3e2723).fillCircle(1145, 198, 2.5).fillCircle(1155, 198, 2.5);
    // A painting by Floyd.
    g.fillStyle(0xbc8a5f).fillRoundedRect(150, 150, 170, 130, 10);
    g.fillStyle(0xfff8e1).fillRect(162, 162, 146, 106);
    g.fillStyle(0x81c784).fillEllipse(235, 250, 140, 40);
    g.fillStyle(0xff8fc8).fillCircle(215, 222, 22);
    g.fillStyle(0xffd43b).fillCircle(280, 190, 14);
    // Bunting along the top.
    const flags = [0xff6b6b, 0xffd43b, 0x69db7c, 0x4dabf7, 0xb197fc, 0xff8fc8];
    const sag = (x: number) => 24 + 26 * Math.sin(Math.PI * ((x % 640) / 640));
    g.lineStyle(3, 0xffffff);
    for (let x = 0; x < W; x += 16) g.lineBetween(x, sag(x), x + 16, sag(x + 16));
    for (let i = 0, x = 130; x < W - 20; x += 62, i++) {
      if (x % 640 < 30 || x % 640 > 610) continue;
      const y = sag(x);
      g.fillStyle(flags[i % flags.length]).fillTriangle(x - 18, y, x + 18, y, x, y + 30);
    }
    // Skirting board and a wooden floor.
    g.fillStyle(0xffffff).fillRect(0, FLOOR_Y - 40, W, 12);
    g.fillStyle(0xe0a96d).fillRect(0, FLOOR_Y - 28, W, H - FLOOR_Y + 28);
    g.lineStyle(2, 0xc68b52, 0.7);
    for (let i = 0, y = FLOOR_Y - 28; y < H; y += 22, i++) {
      g.lineBetween(0, y, W, y);
      for (let x = (i % 2) * 90; x < W; x += 180) g.lineBetween(x, y, x, y + 22);
    }
    // A soft round rug.
    g.fillStyle(0xb39ddb, 0.75).fillEllipse(640, FLOOR_Y + 32, 760, 70);
    g.lineStyle(4, 0xffffff, 0.6).strokeEllipse(640, FLOOR_Y + 32, 720, 56);
  }

  private buildFurniture(): void {
    // Table and chairs (chair backs on the outside).
    this.add.image(TABLE.x, FLOOR_Y, 'playTable').setOrigin(0.5, 1).setDepth(6);
    SEATS_X.forEach((x, i) => this.add.image(x, FLOOR_Y, 'playChair').setOrigin(0.5, 1).setFlipX(i === 1).setDepth(5));
    this.seats = SEATS_X.map((x) => ({ x }));

    // Toy piano, with a glow over each key when it plays.
    this.add.image(PIANO.x, FLOOR_Y, 'toyPiano').setOrigin(0.5, 1).setDepth(5);
    const kw = (PIANO.w - 16) / 8;
    for (let i = 0; i < 8; i++) {
      const kx = PIANO.x - PIANO.w / 2 + 8 + (i + 0.5) * kw;
      this.keys.push(this.add.rectangle(kx, FLOOR_Y - PIANO.h + 34, kw - 3, 46, 0xffffff, 1).setAlpha(0).setDepth(6));
    }

    // Paddling pool: the water behind swimmers, the inflatable rings in front of them.
    this.add.image(POOL.x, POOL_RIM + 4, 'poolBack').setDepth(4);
    this.add.image(POOL.x, FLOOR_Y + 14, 'poolFront').setOrigin(0.5, 1).setDepth(16);

    // Disco mat: rainbow tiles that light up.
    const mg = this.add.graphics().setDepth(2);
    mg.fillStyle(0x5e35b1).fillRoundedRect(MAT.x - MAT.w / 2, FLOOR_Y - 16, MAT.w, 34, 10);
    for (let r = 0; r < 2; r++) {
      for (let i = 0; i < 5; i++) {
        const t = this.add
          .rectangle(MAT.x - MAT.w / 2 + 23 + i * 41, FLOOR_Y - 7 + r * 15, 37, 12, KEY_COLORS[(i + r * 3) % 8])
          .setAlpha(0.55)
          .setDepth(3);
        this.tiles.push(t);
      }
    }

    // Trampoline.
    this.trampImg = this.add.image(TRAMP.x, FLOOR_Y + 4, 'trampoline').setOrigin(0.5, 1).setDepth(5);

    // Surfaces friends can land on (checked top-down).
    this.floor = { kind: 'floor', x1: -1e4, x2: 1e4, y: FLOOR_Y };
    this.surfaces = [
      { kind: 'piano' as Kind, x1: PIANO.x - PIANO.w / 2 + 6, x2: PIANO.x + PIANO.w / 2 - 6, y: PIANO_TOP },
      { kind: 'table' as Kind, x1: TABLE.x - TABLE.w / 2 + 4, x2: TABLE.x + TABLE.w / 2 - 4, y: TABLE_TOP },
      { kind: 'tramp' as Kind, x1: TRAMP.x - TRAMP.w / 2 + 12, x2: TRAMP.x + TRAMP.w / 2 - 12, y: TRAMP_TOP },
      { kind: 'pool' as Kind, x1: POOL.x - POOL.w / 2 + 16, x2: POOL.x + POOL.w / 2 - 16, y: POOL_RIM },
      ...this.seats.map((seat) => ({ kind: 'chair' as Kind, x1: seat.x - 26, x2: seat.x + 26, y: SEAT_Y, seat })),
      this.floor,
    ].sort((a, b) => a.y - b.y);

    // Tappable furniture (pressing on a friend picks them up instead; see press()).
    this.zone(PIANO.x, FLOOR_Y - PIANO.h / 2, PIANO.w, PIANO.h, () => this.pianoTap());
    this.zone(MAT.x, FLOOR_Y - 40, MAT.w, 110, () => this.matTap());
    this.zone(POOL.x, POOL_RIM + 22, POOL.w, 90, () => this.poolTap());
    this.zone(TRAMP.x, FLOOR_Y - 35, TRAMP.w, 80, () => this.trampTap());
    this.zone(TABLE.x, FLOOR_Y - 50, TABLE.w, 100, () => this.tableTap());
  }

  private zone(x: number, y: number, w: number, h: number, fn: () => void): void {
    this.zones.push({ r: new Phaser.Geom.Rectangle(x - w / 2, y - h / 2, w, h), fn });
  }

  private press(p: Phaser.Input.Pointer): void {
    const { worldX: px, worldY: py } = p;
    if (px < 110 && py < 110) return; // the home button
    let best: Body | undefined;
    let bestD = Infinity;
    for (const b of this.bodies) {
      if (b.ptr) continue;
      if (b.state === 'swim' && py > POOL_RIM + 25) continue; // that part of them is under water
      const cy = b.y + b.img.y - b.h / 2;
      const dx = (px - b.x) / (b.w / 2 + GRAB_PAD);
      const dy = (py - cy) / (b.h / 2 + GRAB_PAD);
      if (Math.abs(dx) > 1 || Math.abs(dy) > 1) continue;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = b;
      }
    }
    if (best) return this.pickUp(best, p);
    this.zones.find((z) => z.r.contains(px, py))?.fn();
  }

  private makeBody(key: string, x: number, y: number, height: number, speed: number, side: boolean, ball = false): Body {
    const img = this.add.image(0, 0, key).setOrigin(0.5, 1);
    const base = height / img.height;
    img.setScale(base);
    const c = this.add.container(x, y, [img]).setDepth(30);
    const b: Body = {
      key, c, img, base, w: img.width * base, h: height, side, speed, ball, seed: Math.random() * 100,
      x, y, vx: 0, vy: 0, spin: 0, thrown: false, state: 'air', surf: this.floor, gen: 0, face: 1, walkT: 0,
      hover: { x, y }, nextThink: 0, stayUntil: 0, until: 0, busyUntil: 0, tramp: 0,
      hold: { dx: 0, dy: 0, downX: 0, downY: 0, t: 0, trail: [] }, bumpAt: 0, saidAt: 0,
    };
    if (!ball) addBlinking(this, img);
    this.bodies.push(b);
    return b;
  }

  private friend(key: string): Body | undefined {
    return this.friends.find((f) => f.key === key);
  }

  // ======================= her hands =======================

  private pickUp(b: Body, p: Phaser.Input.Pointer): void {
    if (b.ptr) return;
    this.interrupt(b);
    b.state = 'held';
    b.ptr = p;
    b.vx = b.vy = 0;
    b.hold = { dx: b.x - p.worldX, dy: b.y - p.worldY, downX: p.worldX, downY: p.worldY, t: this.time.now, trail: [] };
    this.sfx('pop', pop);
    this.squish(b, 400);
  }

  private release(b: Body, p: Phaser.Input.Pointer): void {
    const h = b.hold;
    const now = this.time.now;
    b.ptr = undefined;
    b.img.setAngle(0);
    b.state = 'air';
    b.vx = b.vy = 0;
    b.thrown = false;
    if (!b.ball) b.stayUntil = now + STAY_MS; // she chose where they go: they stay there
    const moved = Math.hypot(p.worldX - h.downX, p.worldY - h.downY);
    const tap = moved < TAP_MOVE && now - h.t < TAP_MS;
    if (!tap) {
      // A toss: speed from the last bit of the drag.
      const old = h.trail[0];
      if (old && now - old.t > 8) {
        const s = 1000 / (now - old.t);
        b.vx = (b.x - old.x) * s;
        b.vy = (b.y - old.y) * s;
        const sp = Math.hypot(b.vx, b.vy);
        if (sp > THROW_MAX) {
          b.vx *= THROW_MAX / sp;
          b.vy *= THROW_MAX / sp;
        }
        if (sp > 700) {
          b.thrown = true;
          b.spin = b.vx * 0.5;
          if (!b.ball) {
            this.sfx('whee', whee, 400);
            this.say(b, PLAY_LINES.wheee, 0.6);
          }
        }
      }
    }
    this.snapToSurface(b);
    if (tap) this.tapped(b);
    if (b.key === 'floyd' && b.thrown) {
      const g = b.gen;
      this.time.delayedCall(450, () => b.gen === g && b.state === 'air' && b.vy > -200 && this.takeOff(b));
    }
  }

  /** Let go just below a seat / the pool / a top → put them on it (she aimed for it). */
  private snapToSurface(b: Body): void {
    const slow = Math.hypot(b.vx, b.vy) < 300;
    for (const s of this.surfaces) {
      if (s.kind === 'floor' || b.x < s.x1 || b.x > s.x2 || b.y <= s.y) continue;
      const reach = s.kind === 'pool' ? FLOOR_Y - s.y + 30 : 50;
      if ((s.kind === 'pool' || slow) && b.y < s.y + reach) {
        b.y = s.y - 0.5;
        return;
      }
    }
  }

  /** A quick tap: each friend's own little trick. */
  private tapped(b: Body): void {
    if (b.ball) {
      b.vy = -750;
      this.sfx('pop', pop);
      return;
    }
    sparkleBurst(this, b.x, b.y - b.h / 2, 0xfff176);
    switch (b.key) {
      case 'boing':
        b.vy = -1000;
        this.spinOnce(b, 1, 700);
        this.sfx('bigBoing', bigBoing, 250);
        this.say(b, PLAY_LINES.boing, 1);
        break;
      case 'kitty':
        b.vy = -600;
        this.sfx('pop', pop);
        this.hearts(b.x, b.y - b.h, 3);
        this.say(b, PLAY_LINES.hi, 0.7);
        break;
      case 'dumpling':
        b.vy = -800;
        this.spinOnce(b, -1, 700);
        this.sfx('swish', swish, 200);
        break;
      case 'sushi': {
        b.vy = -450;
        const g = b.gen;
        this.time.delayedCall(650, () => {
          if (b.gen !== g) return;
          const t = this.nearestFriend(b);
          if (t) {
            this.say(b, PLAY_LINES.snack, 1);
            this.tossSnack(b.x, b.y - b.h * 0.75, t);
          }
        });
        break;
      }
      case 'mani':
        b.vy = -450;
        [0, 2, 4, 7].forEach((k, i) => this.time.delayedCall(i * 110, () => this.playKey(k)));
        break;
      case 'floyd':
        this.takeOff(b);
        b.hover = { x: Phaser.Math.Clamp(b.x, 120, W - 120), y: Math.max(140, b.y - 220) };
        this.sfx('swish', swish, 200);
        break;
      default: // Taco & Peso: a twirl
        b.vy = -550;
        this.spinOnce(b, 1, 550);
        note(b.key === 'taco' ? 67 : 72, 0.4);
    }
  }

  // ======================= tappable furniture =======================

  private pianoTap(): void {
    const tune = TUNES[0];
    this.playKey(tune[this.tuneStep++ % tune.length]);
    for (const f of this.friends) if (!f.ptr && Math.abs(f.x - PIANO.x) < 230 && (f.state === 'ground' || f.state === 'busy')) this.bop(f);
  }

  private matTap(): void {
    this.flashTiles();
    [60, 64, 67].forEach((m, i) => this.time.delayedCall(i * 70, () => note(m, 0.35)));
    for (const f of this.friends) {
      if (!f.ptr && f.state === 'ground' && Math.abs(f.x - MAT.x) < MAT.w / 2 + 10) this.danceMove(f, between(0, 3));
    }
    this.startDance();
  }

  private poolTap(): void {
    this.sfx('splash', splash, 250);
    this.splashFx(this.input.activePointer.worldX, POOL_RIM);
    for (const f of this.bodies) {
      if (f.state !== 'swim') continue;
      if (f.key === 'dumpling' && Math.random() < 0.7) this.dumplingLeap(f);
      else this.bop(f);
    }
  }

  private trampTap(): void {
    this.sfx('boing', boing, 150);
    this.tweens.add({ targets: this.trampImg, scaleY: { from: 0.82, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    sparkleBurst(this, TRAMP.x, TRAMP_TOP, 0xb197fc);
    const bb = this.friend('boing');
    if (bb && this.isFree(bb)) this.goTramp(bb);
  }

  private tableTap(): void {
    const sitting = this.friends.filter((f) => f.state === 'sit');
    const t = sitting.length ? pick(sitting) : this.nearestFriendTo(TABLE.x);
    if (!t) return;
    this.sfx('ding', ding, 200);
    sparkleBurst(this, TABLE.x, TABLE_TOP - 10, 0xffeb3b);
    this.tossSnack(TABLE.x, TABLE_TOP - 20, t);
  }

  // ======================= every frame =======================

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    for (const b of this.bodies) this.step(b, dt, time);
    this.bumps(time);
    for (const b of this.bodies) {
      b.c.setPosition(b.x, b.y);
      if (b.side) b.img.setFlipX(b.face < 0);
      let d = b.ball ? 32 : 30;
      if (b.ptr) d = 60;
      else if (b.carriedBy) d = 44;
      else if (b.state === 'fly') d = 46;
      else if (b.state === 'swim' || (b.state === 'air' && this.overPool(b.x) && b.y > POOL_RIM + 2)) d = 14;
      b.c.setDepth(d);
      if (b.bubble?.visible) b.bubble.setPosition(Phaser.Math.Clamp(b.x, 110, W - 110), Math.max(60, b.y - b.h - 34));
    }
  }

  private step(b: Body, dt: number, time: number): void {
    switch (b.state) {
      case 'held': {
        const p = b.ptr!;
        b.x = clampX(p.worldX + b.hold.dx);
        b.y = Phaser.Math.Clamp(p.worldY + b.hold.dy, CEIL + b.h, FLOOR_Y);
        const tr = b.hold.trail;
        tr.push({ x: b.x, y: b.y, t: time });
        while (tr.length > 2 && time - tr[0].t > 100) tr.shift();
        b.img.setAngle(Math.sin(time / 90) * 9); // happy wriggle
        break;
      }
      case 'air':
        this.stepAir(b, dt);
        break;
      case 'ground':
        this.stepGround(b, dt);
        break;
      case 'sit':
        b.x = b.seat ? b.seat.x : b.x;
        b.y = SEAT_Y;
        break;
      case 'swim': {
        const inner = POOL.w / 2 - 40;
        b.x = Phaser.Math.Clamp(b.x + Math.sin(time / 1300 + b.seed) * 14 * dt, POOL.x - inner, POOL.x + inner);
        b.y = POOL_RIM + b.h * (b.ball ? 0.35 : 0.55) + Math.sin(time / 380 + b.seed) * 4;
        if (b.ball && time > b.until) this.leavePool(b);
        break;
      }
      case 'carried': {
        const f = b.carriedBy!;
        b.x = f.x;
        b.y = f.y + b.h - 4;
        b.img.setAngle(Math.sin(time / 200) * 10);
        break;
      }
      case 'fly':
        this.stepFly(b, dt, time);
        break;
      case 'busy':
        if (time > b.busyUntil) this.toGround(b);
        break;
    }
    if (b.ball || b.ptr) return;
    const idle =
      (b.state === 'ground' && b.walkTo === undefined) || (b.state === 'fly' && !b.flyTo) || b.state === 'sit' || b.state === 'swim';
    if (idle && time >= b.nextThink) this.think(b);
  }

  private stepAir(b: Body, dt: number): void {
    const py = b.y;
    b.vy += GRAVITY * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < WALL_L) {
      b.x = WALL_L;
      b.vx = Math.abs(b.vx) * 0.6;
    } else if (b.x > WALL_R) {
      b.x = WALL_R;
      b.vx = -Math.abs(b.vx) * 0.6;
    }
    if (b.y - b.h < CEIL) {
      b.y = CEIL + b.h;
      if (b.vy < 0) b.vy = -b.vy * 0.3;
    }
    if (b.spin) b.img.angle += b.spin * dt;
    else if (b.ball) b.img.angle += b.vx * dt * 1.5;
    if (b.vy < 0) return;
    for (const s of this.surfaces) {
      if (b.x < s.x1 || b.x > s.x2) continue;
      const crossed = s.kind === 'floor' ? b.y >= s.y : py <= s.y + 0.5 && b.y >= s.y;
      if (crossed) {
        this.land(b, s);
        return;
      }
    }
  }

  private stepGround(b: Body, dt: number): void {
    if (b.y > FLOOR_Y) b.y = FLOOR_Y;
    if (b.ball) {
      b.vx *= Math.pow(0.35, dt);
      if (Math.abs(b.vx) < 5) b.vx = 0;
      b.x += b.vx * dt;
      b.img.angle += b.vx * dt * 1.9;
      if (b.x < WALL_L || b.x > WALL_R) {
        b.x = clampX(b.x);
        b.vx = -b.vx * 0.7;
      }
    } else if (b.walkTo !== undefined) {
      const dx = b.walkTo - b.x;
      if (Math.abs(dx) < 6) {
        b.walkTo = undefined;
        b.img.setY(0).setAngle(0);
        const f = b.onArrive;
        b.onArrive = undefined;
        f?.();
      } else {
        b.face = Math.sign(dx);
        b.x += b.face * Math.min(b.speed * dt, Math.abs(dx));
        b.walkT += dt;
        const ph = b.walkT * (b.key === 'boing' ? 9 : 11);
        const lift = b.key === 'boing' ? 22 : b.key === 'dumpling' ? 8 : 6;
        b.img.setY(-Math.abs(Math.sin(ph)) * lift);
        b.img.setAngle(b.side && b.key !== 'dumpling' ? 0 : Math.sin(ph) * (b.key === 'dumpling' ? 10 : 7));
      }
    }
    if (b.state === 'ground' && b.surf.kind !== 'floor' && (b.x < b.surf.x1 || b.x > b.surf.x2)) {
      b.state = 'air'; // walked (or rolled) off the edge
      b.vy = 0;
    }
  }

  private stepFly(b: Body, dt: number, time: number): void {
    const t = b.flyTo ? b.flyTo() : b.hover;
    const dx = t.x - b.x;
    const dy = t.y - b.y;
    const d = Math.hypot(dx, dy);
    const sp = Math.min(FLY_SPEED, d * 3);
    if (d > 1) {
      b.vx = (dx / d) * sp;
      b.vy = (dy / d) * sp;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    if (Math.abs(dx) > 4) b.face = Math.sign(dx);
    b.img.setScale(b.base, b.base * (1 + 0.14 * Math.sin(time / 60))); // flap flap
    b.img.setY(Math.sin(time / 300) * 5);
    if (b.flyTo && d < 12) {
      const f = b.onArrive;
      b.flyTo = undefined;
      b.onArrive = undefined;
      f?.();
    }
  }

  private land(b: Body, s: Surface): void {
    const impact = b.vy;
    b.y = s.y;
    if (b.spin) {
      b.spin = 0;
      b.img.setAngle(0);
    }
    if (!b.ball) {
      this.tweens.killTweensOf(b.img);
      b.img.setAngle(0).setScale(b.base).setY(0);
    }
    if (s.kind === 'tramp') return this.trampBounce(b);
    if (s.kind === 'pool') return this.enterPool(b);
    if (s.kind === 'chair' && !b.ball) {
      const seat = s.seat!;
      if (!seat.who) return this.sitDown(b, s);
      b.vy = -450; // someone's already sitting there: boing off
      b.vx = (b.x < seat.x ? -1 : 1) * 220;
      this.sfx('bonk', bonk, 300);
      return;
    }
    b.thrown = false;
    if (impact > (b.ball ? 160 : SETTLE_SPEED)) {
      b.vy = -impact * (b.ball ? 0.62 : BOUNCE);
      b.vx *= b.ball ? 0.85 : 0.6;
      this.squish(b, impact);
      if (b.ball && impact > 500) this.sfx('ball', pop, 200);
      if (!b.ball && impact > 900) this.sfx('boing', boing, 150);
      return;
    }
    b.vy = 0;
    b.state = 'ground';
    b.surf = s;
    b.tramp = 0;
    if (!b.ball) {
      b.vx = 0;
      this.squish(b, impact);
      b.nextThink = this.time.now + between(700, 1600) + (b.key === 'floyd' ? 3000 : 0);
    }
  }

  /** Thrown friends (and the ball) bump into others; the ball gets kicked by whoever it touches. */
  private bumps(time: number): void {
    for (const a of this.bodies) {
      if (a.state !== 'air' && !(a.ball && a.state === 'ground')) continue;
      const fast = a.thrown && Math.hypot(a.vx, a.vy) > BUMP_SPEED;
      if (!fast && !a.ball) continue;
      if (time < a.bumpAt) continue;
      for (const o of this.friends) {
        if (o === a || o.ptr || o.carriedBy || !this.touching(a, o)) continue;
        if (fast && ['ground', 'sit', 'busy'].includes(o.state)) {
          a.bumpAt = time + 450;
          this.bump(a, o);
          break;
        }
        if (a.ball && !fast && (o.state === 'ground' || o.state === 'air')) {
          a.bumpAt = time + 350;
          this.kick(o);
          break;
        }
      }
    }
  }

  private touching(a: Body, o: Body): boolean {
    return Math.abs(a.x - o.x) < (a.w + o.w) * 0.35 && a.y > o.y - o.h * 0.9 && a.y - a.h < o.y;
  }

  private bump(a: Body, o: Body): void {
    this.sfx('bonk', bonk, 300);
    this.hearts((a.x + o.x) / 2, Math.min(a.y, o.y) - 60, 2);
    if (o.state === 'ground') {
      this.interrupt(o);
      o.state = 'air';
      o.vy = -380;
      o.vx = Math.sign(a.vx || 1) * 160;
    } else {
      this.bop(o);
    }
    this.say(o, PLAY_LINES.bump, 0.7);
    a.vx *= -0.35;
  }

  private kick(o: Body): void {
    const ball = this.ball;
    const dir = Math.sign(ball.x - o.x) || o.face;
    ball.state = 'air';
    ball.thrown = false;
    ball.vx = dir * between(380, 600);
    ball.vy = -between(380, 620);
    ball.y = Math.min(ball.y, ball.surf.y) - 1;
    this.sfx('ball', pop, 150);
    if (o.state === 'ground' && o.walkTo === undefined) this.bop(o);
  }

  // ======================= getting about =======================

  /** Stop whatever they were doing (picked up, bumped, ...). */
  private interrupt(b: Body): void {
    b.gen++;
    b.walkTo = undefined;
    b.onArrive = undefined;
    b.flyTo = undefined;
    b.spin = 0;
    b.tramp = 0;
    this.tweens.killTweensOf(b.img);
    b.img.setAngle(0).setScale(b.base).setY(0);
    this.leaveSeat(b);
    if (b.carrying) this.drop(b);
    if (b.carriedBy) {
      const fl = b.carriedBy;
      b.carriedBy = undefined;
      fl.carrying = undefined;
      fl.flyTo = undefined;
      fl.onArrive = undefined;
      fl.nextThink = this.time.now + 1200;
      b.state = 'air';
    }
  }

  private leaveSeat(b: Body): void {
    if (b.seat) b.seat.who = undefined;
    b.seat = undefined;
  }

  private goTo(b: Body, x: number, then?: () => void): void {
    b.gen++;
    b.walkTo = clampX(x);
    b.onArrive = then;
    b.walkT = 0;
  }

  /** A hop that lands exactly on (tx, ty), going `apex` px above the higher end. */
  private jumpTo(b: Body, tx: number, ty: number, apex: number): void {
    this.leaveSeat(b);
    b.walkTo = undefined;
    b.onArrive = undefined;
    b.img.setY(0).setAngle(0);
    tx = clampX(tx);
    const peak = Math.min(b.y, ty) - apex;
    const up = Math.max(1, b.y - peak);
    const down = Math.max(1, ty - peak);
    const t = Math.sqrt((2 * up) / GRAVITY) + Math.sqrt((2 * down) / GRAVITY);
    b.vy = -Math.sqrt(2 * GRAVITY * up);
    b.vx = (tx - b.x) / t;
    if (Math.abs(b.vx) > 5) b.face = Math.sign(b.vx);
    b.state = 'air';
    b.thrown = false;
  }

  private toGround(b: Body): void {
    b.state = 'ground';
    b.img.setY(0).setAngle(0).setScale(b.base);
    b.nextThink = this.time.now + between(900, 2000);
  }

  private busy(b: Body, ms: number): void {
    b.state = 'busy';
    b.walkTo = undefined;
    b.busyUntil = this.time.now + ms;
  }

  private isFree(b: Body): boolean {
    return !b.ptr && !b.carriedBy && b.state === 'ground' && b.surf.kind === 'floor' && this.time.now >= b.stayUntil;
  }

  private overPool(x: number): boolean {
    return Math.abs(x - POOL.x) < POOL.w / 2 - 10;
  }

  private sitDown(b: Body, s: Surface): void {
    const seat = s.seat!;
    seat.who = b;
    b.seat = seat;
    b.state = 'sit';
    b.surf = s;
    b.thrown = false;
    b.vx = b.vy = 0;
    b.x = seat.x;
    b.face = seat.x < TABLE.x ? 1 : -1;
    b.until = this.time.now + between(SIT_MS, SIT_MS * 1.6);
    b.nextThink = b.until;
    this.squish(b, 500);
  }

  private hopOffSeat(b: Body): void {
    const seat = b.seat!;
    const out = seat.x < TABLE.x ? -1 : 1;
    this.jumpTo(b, seat.x + out * 70, FLOOR_Y, 50);
  }

  private hopDown(b: Body): void {
    const s = b.surf;
    let dir = b.x < (s.x1 + s.x2) / 2 ? -1 : 1;
    let tx = dir < 0 ? s.x1 - 50 : s.x2 + 50;
    if (tx < WALL_L || tx > WALL_R) {
      dir = -dir;
      tx = dir < 0 ? s.x1 - 50 : s.x2 + 50;
    }
    this.jumpTo(b, tx, FLOOR_Y, 50);
  }

  private enterPool(b: Body): void {
    b.state = 'swim';
    b.thrown = false;
    b.vx = b.vy = 0;
    b.tramp = 0;
    b.surf = this.floor;
    const inner = POOL.w / 2 - 40;
    b.x = Phaser.Math.Clamp(b.x, POOL.x - inner, POOL.x + inner);
    this.sfx('splash', splash, 250);
    this.splashFx(b.x, POOL_RIM);
    const now = this.time.now;
    b.until = now + (b.key === 'dumpling' ? 0 : between(SWIM_MS, SWIM_MS * 1.5));
    b.nextThink = now + between(1500, 3500);
    if (!b.ball && b.key !== 'dumpling') this.say(b, PLAY_LINES.splash, 0.6);
  }

  private leavePool(b: Body): void {
    const side = b.x < POOL.x ? -1 : 1;
    this.jumpTo(b, POOL.x + side * (POOL.w / 2 + 55), FLOOR_Y, 110);
  }

  private trampBounce(b: Body): void {
    b.tramp++;
    this.tweens.add({ targets: this.trampImg, scaleY: { from: 0.82, to: 1 }, duration: 260, ease: 'Back.easeOut' });
    if (b.tramp <= TRAMP_BOUNCES) {
      b.vy = -TRAMP_VY * (b.ball ? 0.8 : 1);
      b.vx = (TRAMP.x - b.x) * 1.5; // back towards the middle
      this.sfx('boing', b.tramp === TRAMP_BOUNCES ? bigBoing : boing, 150);
      if (!b.ball && b.tramp === 2) {
        this.say(b, PLAY_LINES.wheee, 0.6);
        if (b.key === 'boing') this.spinOnce(b, 1, 600);
      }
    } else {
      b.tramp = 0; // had enough: hop off (towards the room)
      b.vy = -700;
      b.vx = -300;
    }
    b.state = 'air';
  }

  // ======================= little routines =======================

  private think(b: Body): void {
    const now = this.time.now;
    b.nextThink = now + between(THINK_MIN_MS, THINK_MAX_MS);
    if (now < b.stayUntil) {
      if (Math.random() < 0.3) this.bop(b, 10); // staying put: just a little wiggle now and then
      return;
    }
    if (b.key === 'floyd') return this.floydThink(b);
    if (b.key === 'dumpling') return this.dumplingThink(b);
    if (b.state === 'sit') {
      if (now >= b.until) this.hopOffSeat(b);
      return;
    }
    if (b.state === 'swim') {
      if (now >= b.until) this.leavePool(b);
      return;
    }
    if (b.surf.kind !== 'floor') return this.hopDown(b);
    const plans = PLANS[b.key] ?? [['wander', 1]];
    for (let tries = 0; tries < 3; tries++) if (this.doPlan(b, weighted(plans))) return;
    this.wander(b);
  }

  private doPlan(b: Body, plan: Plan): boolean {
    switch (plan) {
      case 'wander': this.wander(b); return true;
      case 'rest': this.rest(b); return true;
      case 'sit': return this.goSit(b);
      case 'ball': return this.goKick(b);
      case 'tramp': return this.goTramp(b);
      case 'pool': return this.goPool(b);
      case 'leapfrog': return this.leapfrog(b);
      case 'follow': return this.follow(b, this.friend('boing'));
      case 'serve': return this.serve(b);
      case 'piano': return this.goPiano(b);
      case 'dance': return this.startDance();
    }
  }

  private wander(b: Body): void {
    this.goTo(b, between(WALL_L + 30, WALL_R - 30));
  }

  /** Stand still; say hi to a friend who's close by. */
  private rest(b: Body): void {
    const near = this.friends.find((f) => f !== b && f.state === 'ground' && Math.abs(f.x - b.x) < 130);
    if (near) {
      b.face = Math.sign(near.x - b.x) || 1;
      this.bop(b);
      this.hearts((b.x + near.x) / 2, b.y - b.h - 10, 2);
      this.say(b, PLAY_LINES.hi, 0.5);
    } else {
      b.face = -b.face;
    }
  }

  private goSit(b: Body): boolean {
    const free = this.seats.filter((s) => !s.who);
    if (!free.length) return false;
    const seat = free.reduce((m, s) => (Math.abs(s.x - b.x) < Math.abs(m.x - b.x) ? s : m));
    const out = seat.x < TABLE.x ? -1 : 1;
    this.goTo(b, seat.x + out * 70, () => {
      if (seat.who) return;
      this.jumpTo(b, seat.x, SEAT_Y, 60);
    });
    return true;
  }

  private goKick(b: Body): boolean {
    const ball = this.ball;
    if (ball.ptr || ball.state === 'swim' || ball.surf.kind !== 'floor') return false;
    this.goTo(b, ball.x, () => {
      if (Math.abs(ball.x - b.x) < 80 && ball.state === 'ground') this.kick(b);
    });
    return true;
  }

  private goTramp(b: Body): boolean {
    this.goTo(b, TRAMP.x - TRAMP.w / 2 - 55, () => this.jumpTo(b, TRAMP.x - 20, TRAMP_TOP, 140));
    return true;
  }

  private goPool(b: Body): boolean {
    const side = b.x < POOL.x ? -1 : 1;
    this.goTo(b, POOL.x + side * (POOL.w / 2 + 50), () => this.jumpTo(b, POOL.x + side * 40, POOL_RIM, 130));
    return true;
  }

  /** Boing-Boing: run up to a friend and boing right over them. */
  private leapfrog(b: Body): boolean {
    const others = this.friends.filter((f) => f !== b && f.state === 'ground' && f.surf.kind === 'floor');
    if (!others.length) return false;
    const f = pick(others);
    let dir = b.x < f.x ? 1 : -1;
    if (f.x + dir * 150 > WALL_R || f.x + dir * 150 < WALL_L) dir = -dir;
    this.goTo(b, f.x - dir * 170, () => {
      if (f.state !== 'ground' || Math.abs(f.x - b.x) > 320) return;
      const d = Math.sign(f.x - b.x) || dir;
      this.jumpTo(b, f.x + d * 150, FLOOR_Y, f.h + 70);
      this.spinOnce(b, d, 650);
      this.sfx('boing', boing, 150);
      this.say(b, PLAY_LINES.boing, 0.5);
    });
    return true;
  }

  /** Kitty Cat: tag along behind Boing-Boing. */
  private follow(b: Body, leader?: Body): boolean {
    if (!leader || leader.ptr || Math.abs(leader.x - b.x) < 90) return false;
    this.goTo(b, leader.x - (leader.face || 1) * 85);
    return true;
  }

  /** Sushi-cat: take a snack to a friend (friends at the table first). */
  private serve(b: Body): boolean {
    const hungry = this.friends.filter((f) => f !== b && !f.ptr && ['ground', 'sit', 'swim', 'busy'].includes(f.state));
    if (!hungry.length) return false;
    const sitting = hungry.filter((f) => f.state === 'sit');
    const t = sitting.length && Math.random() < 0.75 ? pick(sitting) : pick(hungry);
    let x: number;
    if (t.state === 'swim') x = POOL.x + (b.x < POOL.x ? -1 : 1) * (POOL.w / 2 + 40);
    else x = t.x + (b.x < t.x ? -1 : 1) * 85;
    this.goTo(b, x, () => {
      if (t.ptr) return;
      this.busy(b, 1000);
      b.face = t.x >= b.x ? 1 : -1;
      this.bop(b);
      this.say(b, PLAY_LINES.snack);
      this.tossSnack(b.x, b.y - b.h * 0.75, t);
    });
    return true;
  }

  private tossSnack(x0: number, y0: number, t: Body): void {
    const key = t.key === 'dumpling' ? 'shrimp' : pick(SNACKS);
    const s = this.add.image(x0, y0, key).setDepth(48).setScale(0.8);
    this.sfx('pop', pop);
    this.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 600,
      ease: 'Sine.easeInOut',
      onUpdate: (tw) => {
        const k = tw.getValue() ?? 0;
        const tx = t.x;
        const ty = t.y - t.h * 0.6;
        s.setPosition(x0 + (tx - x0) * k, y0 + (ty - y0) * k - Math.sin(k * Math.PI) * 110);
        s.setAngle(k * 360);
      },
      onComplete: () => this.nom(t, s),
    });
  }

  /** Nom nom nom. */
  private nom(t: Body, s: Phaser.GameObjects.Image): void {
    this.sfx('pop', pop);
    this.time.delayedCall(220, () => this.sfx('pop2', pop));
    this.tweens.add({ targets: s, scale: 0, duration: 520, ease: 'Quad.easeIn', onComplete: () => s.destroy() });
    if (!t.ptr && t.state !== 'fly') {
      this.tweens.add({ targets: t.img, scaleY: t.base * 0.86, duration: 110, yoyo: true, repeat: 2 });
    }
    this.hearts(t.x, t.y - t.h, 3);
    this.say(t, PLAY_LINES.yum, 0.6);
    if (t.state === 'ground' && t.walkTo === undefined) this.busy(t, 900);
  }

  private goPiano(b: Body): boolean {
    if (this.time.now < this.pianoUntil) return false;
    this.pianoUntil = this.time.now + 6000;
    this.goTo(b, PIANO.x - PIANO.w / 2 - 30, () => this.playPiano(b));
    return true;
  }

  /** Mani (or whoever's at the piano) plays a little tune. */
  private playPiano(b: Body): void {
    const tune = pick(TUNES);
    const g = b.gen;
    this.busy(b, tune.length * PIANO_NOTE_MS + 300);
    this.pianoUntil = b.busyUntil + 2000;
    b.face = 1;
    this.say(b, PLAY_LINES.piano, 0.5);
    tune.forEach((k, i) =>
      this.time.delayedCall(i * PIANO_NOTE_MS, () => {
        if (b.gen !== g || b.state !== 'busy') return;
        this.playKey(k);
        this.bop(b, 10);
      }),
    );
  }

  private playKey(k: number): void {
    note(KEY_MIDI[k], 0.5);
    const key = this.keys[k];
    key.setAlpha(0.9);
    this.tweens.add({ targets: key, alpha: 0, duration: 320 });
    const n = this.add.image(key.x, PIANO_TOP - 10, 'noteGem').setTint(KEY_COLORS[k]).setScale(0.42).setDepth(50);
    this.tweens.add({ targets: n, y: n.y - 100, x: n.x + between(-20, 20), alpha: 0, duration: 1000, onComplete: () => n.destroy() });
  }

  /** Taco and Peso meet on the disco mat and dance together. */
  private startDance(): boolean {
    if (this.dancing) return false;
    const ds = ['taco', 'peso'].map((k) => this.friend(k)).filter((d): d is Body => !!d && this.isFree(d));
    if (!ds.length) return false;
    this.dancing = true;
    const gens = new Map<Body, number>();
    let arrived = 0;
    let started = false;
    const go = () => {
      if (started) return;
      started = true;
      this.danceParty(ds.filter((d) => d.gen === gens.get(d) && d.state === 'busy'));
    };
    ds.forEach((d, i) => {
      const spot = MAT.x + (ds.length === 1 ? 0 : i === 0 ? -50 : 50);
      this.goTo(d, spot, () => {
        this.busy(d, 9000);
        arrived++;
        if (arrived === ds.length) go();
      });
      gens.set(d, d.gen);
    });
    this.time.delayedCall(7000, go);
    this.say(ds[0], PLAY_LINES.dance, 0.8);
    return true;
  }

  private danceParty(ds: Body[]): void {
    if (!ds.length) {
      this.dancing = false;
      return;
    }
    const gens = ds.map((d) => d.gen);
    const ok = (d: Body, i: number) => d.gen === gens[i] && d.state === 'busy';
    ds.forEach((d) => (d.busyUntil = this.time.now + DANCE_STEPS * DANCE_STEP_MS + 2000));
    for (let k = 0; k < DANCE_STEPS; k++) {
      this.time.delayedCall(k * DANCE_STEP_MS, () => {
        if (!ds.some(ok)) return;
        note(DANCE_TUNE[k], 0.35);
        this.flashTiles();
        ds.forEach((d, i) => ok(d, i) && this.danceMove(d, (k + i * 2) % 4));
      });
    }
    this.time.delayedCall(DANCE_STEPS * DANCE_STEP_MS + 200, () => {
      this.dancing = false;
      const still = ds.filter(ok);
      still.forEach((d) => this.toGround(d));
      if (still.length) {
        this.sfx('ding', ding, 200);
        this.hearts(MAT.x, FLOOR_Y - 130, 4);
      }
    });
  }

  private danceMove(d: Body, m: number): void {
    const img = d.img;
    this.tweens.killTweensOf(img);
    img.setAngle(0).setScale(d.base).setY(0);
    if (m === 0) this.tweens.add({ targets: img, y: -45, duration: 200, yoyo: true, ease: 'Quad.easeOut' });
    else if (m === 1) this.spinOnce(d, 1, 400);
    else if (m === 2) this.tweens.add({ targets: img, angle: -18, duration: 110, yoyo: true, repeat: 1 });
    else this.tweens.add({ targets: img, scaleY: d.base * 0.8, scaleX: d.base * 1.12, duration: 150, yoyo: true });
  }

  private flashTiles(): void {
    for (const t of this.tiles) {
      t.setFillStyle(pick(KEY_COLORS)).setAlpha(1);
      this.tweens.add({ targets: t, alpha: 0.55, duration: 420 });
    }
  }

  private dumplingThink(b: Body): void {
    if (b.state === 'swim') {
      if (Math.random() < 0.55) this.dumplingLeap(b);
      return;
    }
    if (b.state === 'sit' && this.time.now < b.until) return;
    // On land: flop back home to the pool.
    const side = b.x < POOL.x ? -1 : 1;
    const dive = () => this.jumpTo(b, POOL.x + side * 30, POOL_RIM, 120);
    const edge = POOL.x + side * (POOL.w / 2 + 40);
    if (b.state === 'sit' || b.surf.kind !== 'floor' || Math.abs(b.x - edge) < 220) dive();
    else this.goTo(b, edge, dive);
  }

  private dumplingLeap(b: Body): void {
    const tx = POOL.x + between(-70, 70);
    this.jumpTo(b, tx, POOL_RIM, between(150, 250));
    this.splashFx(b.x, POOL_RIM);
    this.sfx('splash', splash, 250);
    this.spinOnce(b, -b.face, 750);
    this.say(b, PLAY_LINES.wheee, 0.3);
  }

  // ---------- Floyd ----------

  private takeOff(b: Body): void {
    this.leaveSeat(b);
    b.state = 'fly';
    b.walkTo = undefined;
    b.thrown = false;
    b.hover = { x: Phaser.Math.Clamp(b.x, 120, W - 120), y: between(150, 300) };
    b.nextThink = this.time.now + between(1500, 3000);
  }

  private floydThink(b: Body): void {
    if (b.state !== 'fly') return this.takeOff(b);
    const r = Math.random();
    if (r < FLOYD_CARRY_CHANCE && this.floydCarry(b)) return;
    if (r < 0.6) {
      // Perch on the table, the piano or the floor for a bit.
      const s = pick(this.surfaces.filter((x) => x.kind === 'table' || x.kind === 'piano' || x.kind === 'floor'));
      const x = s.kind === 'floor' ? between(WALL_L + 40, WALL_R - 40) : between(s.x1 + 20, s.x2 - 20);
      b.flyTo = () => ({ x, y: s.y - 30 });
      b.onArrive = () => {
        b.state = 'air';
        b.vx = b.vy = 0;
        b.img.setScale(b.base).setY(0);
      };
      return;
    }
    b.hover = { x: between(120, W - 120), y: between(130, 320) };
  }

  /** Floyd swoops down, picks a friend up and drops them somewhere fun. */
  private floydCarry(b: Body): boolean {
    const now = this.time.now;
    const who = this.friends.filter((f) => f !== b && !f.ptr && !f.carriedBy && f.state === 'ground' && now >= f.stayUntil);
    if (!who.length) return false;
    const f = pick(who);
    b.flyTo = () => ({ x: f.x, y: f.y - f.h - 8 });
    b.onArrive = () => {
      if (f.state !== 'ground' || f.ptr || f.carriedBy || this.time.now < f.stayUntil) return;
      this.interrupt(f);
      f.state = 'carried';
      f.carriedBy = b;
      b.carrying = f;
      this.sfx('whee', whee, 400);
      this.say(b, PLAY_LINES.fly, 0.7);
      const spots: Point[] = [
        { x: TRAMP.x - 10, y: 210 },
        { x: POOL.x, y: 240 },
        { x: between(150, W - 150), y: 250 },
        ...this.seats.filter((s) => !s.who).map((s) => ({ x: s.x, y: 280 })),
      ];
      const spot = pick(spots);
      b.flyTo = () => spot;
      b.onArrive = () => this.drop(b);
    };
    return true;
  }

  private drop(b: Body): void {
    const f = b.carrying;
    if (!f) return;
    b.carrying = undefined;
    f.carriedBy = undefined;
    f.state = 'air';
    f.vx = b.vx * 0.3;
    f.vy = 0;
    f.img.setAngle(0);
    b.hover = { x: b.x, y: 160 };
    b.nextThink = this.time.now + 2000;
  }

  // ======================= little effects =======================

  private nearestFriend(b: Body): Body | undefined {
    return this.nearestFriendTo(b.x, b);
  }

  private nearestFriendTo(x: number, not?: Body): Body | undefined {
    let best: Body | undefined;
    for (const f of this.friends) {
      if (f === not || f.ptr || f.carriedBy || f.state === 'fly') continue;
      if (!best || Math.abs(f.x - x) < Math.abs(best.x - x)) best = f;
    }
    return best;
  }

  private squish(b: Body, impact: number): void {
    const k = Phaser.Math.Clamp(impact / 1500, 0.06, 0.3);
    this.tweens.add({
      targets: b.img,
      scaleX: { from: b.base * (1 + k), to: b.base },
      scaleY: { from: b.base * (1 - k), to: b.base },
      duration: 240,
      ease: 'Back.easeOut',
    });
  }

  private bop(b: Body, height = 22): void {
    this.tweens.add({ targets: b.img, y: -height, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
  }

  private spinOnce(b: Body, dir: number, ms: number): void {
    this.tweens.add({ targets: b.img, angle: { from: 0, to: 360 * (dir < 0 ? -1 : 1) }, duration: ms, onComplete: () => b.img.setAngle(0) });
  }

  private hearts(x: number, y: number, n: number): void {
    for (let i = 0; i < n; i++) {
      const h = this.add.image(x + between(-30, 30), y, 'heart').setScale(0.6).setDepth(900);
      this.tweens.add({ targets: h, y: y - between(50, 90), alpha: 0, scale: 0.9, delay: i * 90, duration: 800, onComplete: () => h.destroy() });
    }
  }

  private splashFx(x: number, y: number): void {
    const p = this.add.particles(x, y, 'droplet', {
      speed: { min: 150, max: 340 },
      angle: { min: 220, max: 320 },
      gravityY: 900,
      lifespan: 700,
      scale: { start: 1.3, end: 0.4 },
      emitting: false,
    });
    p.setDepth(20);
    p.explode(14);
    this.time.delayedCall(900, () => p.destroy());
  }

  private say(b: Body, lines: readonly string[], chance = SAY_CHANCE): void {
    const now = this.time.now;
    if (Math.random() > chance || now - b.saidAt < 3000 || now - this.saidAt < 900) return;
    b.saidAt = this.saidAt = now;
    b.bubble ??= new SpeechBubble(this);
    b.bubble.say(pick(lines), 1500);
  }

  /** Play a sound, but not the same one too many times at once (lots of friends!). */
  private sfx(name: string, fn: () => void, ms = 120): void {
    const now = this.time.now;
    if (now - (this.sfxAt[name] ?? -1e9) < ms) return;
    this.sfxAt[name] = now;
    fn();
  }
}

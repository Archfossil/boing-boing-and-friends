import Phaser from 'phaser';
import { boing, bigBoing, ding, hiss, skitter, bonk, yay, pop, zoom, whee } from '../audio/sfx';
import { KITTY_LINES, pick } from '../game/characters';
import { loadLevel, saveLevel, LEVEL_COUNT } from '../game/progress';
import { wordForLevel } from '../game/letters';
import { playMusic } from '../audio/music';
import { W, H, levelBanner, textStyle, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, SpeechBubble, gradientBackground } from '../game/ui';

// Boing-Boing's Big Adventure: a speedy, explorable platformer.
// Hold ◀ / ▶ (left side of the screen) to run, tap the right side to jump (tap again
// in the air for a double jump). Rolling hills build up speed, boost pads zoom,
// loop-de-loops spin, mushrooms launch. Jump on a baddie to bop it; walking into one
// is just a bump. Falling down a hole: Kitty Cat catches her. Nothing is ever lost.

// ---------- tunables (a grown-up can tweak these) ----------
const GRAVITY = 1500; // Boing-Boing's own gravity (this scene doesn't use Arcade bodies for her)
const RUN_ACCEL = 1000; // how fast holding ▶ gets her up to running speed
const RUN_MAX = 560; // top speed from running alone; hills and boosts can go faster
const FRICTION = 700; // slowing down when nothing is held
const BRAKE = 2600; // slowing down when holding the other way
const SLOPE_PULL = 1300; // how strongly hills speed her up / slow her down
const MAX_SPEED = 1500;
const AIR_ACCEL = 1000;
const JUMP_V = 820;
const DOUBLE_JUMP_V = 700;
const MAX_FALL = 1600;
const ROLL_SPEED = 750; // faster than this on the ground = she curls into a ball and bops baddies
const BOOST_SPEED = 1150;
const SPRING_V = 1400; // straight-up mushroom
const SPRING_MAX_VX = 350; // up-mushrooms slow her sideways so the high route is easy to land on
const DIAG_SPRING = { vx: 700, vy: -1000 }; // tilted mushroom
const LOOP_MIN_SPEED = 950; // loops always succeed: she's given at least this speed
const LOOP_SHIFT = 120; // the loop is a little corkscrew so she comes out further along
const BOP_BOUNCE = 650;
const SHOO_CHANCE = 0.25; // how often Kitty Cat chases a baddie away for you
const HINT_IDLE_MS = 6000; // standing still this long → Kitty points the way
const BODY_R = 44; // feet → middle of Boing-Boing's picture
const KITTY_LAG = 22; // frames Kitty Cat trails behind on Boing-Boing's path

// ---------- the level ----------
// Terrain is a list of ground pieces; between pieces are holes. Each piece is a list of
// [x, y] points joined by smooth hills (or a straight ramp when the point says 'lin').
// y grows downward; the world is `height` tall. Everything else is placed by x.

type Pt = [number, number] | [number, number, 'lin'];
interface HeartSpec { x: number; n: number; y?: number; dx?: number; dy?: number; arc?: number } // no y = follow the ground
interface PlatformSpec { x: number; y: number; w: number; dx?: number; dy?: number; ms?: number } // dx/dy = moving
interface Theme { skyTop: number; skyBottom: number; grass: number; grassEdge: number; dirt: number; deepDirt: number; pebble: number; hillTint: number; treeTint?: number; cloudTint?: number }
interface LevelSpec {
  theme: Theme;
  width: number;
  height: number;
  startX: number;
  goalX: number;
  terrain: Pt[][];
  platforms: PlatformSpec[];
  springs: { x: number; diag?: boolean }[];
  boosts: number[];
  loops: number[]; // entry x; needs flat ground ~240px before and ~360px after
  hearts: HeartSpec[];
  snakes: { x: number; range: number }[];
  spiders: { x: number; top: number; drop: number }[];
}

const MEADOW: LevelSpec = {
  theme: { skyTop: 0x9be7ff, skyBottom: 0xfff1f8, grass: 0x81c784, grassEdge: 0x66bb6a, dirt: 0xbc9a84, deepDirt: 0xa1887f, pebble: 0x8d6e63, hillTint: 0xffffff },
  width: 12900,
  height: 1700,
  startX: 200,
  goalX: 12600,
  terrain: [
    // Start meadow → big valley with a boost → ramp launch over a hole
    [[-400, 1350], [900, 1350], [1200, 1270], [1450, 1270], [1750, 1350], [2100, 1350], [2600, 1520], [2900, 1520, 'lin'], [3300, 1260]],
    // Landing → loop → mushroom to the high route; low route of rolling hills → big downhill → loop 2
    [[3550, 1260], [4700, 1260], [5100, 1380], [5500, 1380], [5800, 1280], [6100, 1280], [6500, 1420], [6900, 1420],
      [7300, 1300], [7700, 1300], [8300, 1520], [9300, 1520], [9700, 1340], [10000, 1340]],
    // After the floating-platform holes: last hill and the goal balloon
    [[11150, 1340], [11600, 1340], [11900, 1240], [12900, 1240]],
  ],
  platforms: [
    // High route (reached from the mushroom after loop 1)
    { x: 4750, y: 900, w: 850 },
    { x: 5750, y: 840, w: 300 },
    { x: 6200, y: 800, w: 300 },
    { x: 6720, y: 850, w: 240, dx: 120, ms: 3200 },
    { x: 7230, y: 900, w: 300 },
    { x: 7680, y: 960, w: 300 },
    // Hop across the holes
    { x: 10120, y: 1370, w: 220 },
    { x: 10480, y: 1330, w: 220, dy: 70, ms: 2600 },
    { x: 10840, y: 1370, w: 200 },
  ],
  springs: [{ x: 500 }, { x: 4600 }, { x: 11450, diag: true }],
  boosts: [2750, 3850, 8400],
  loops: [4150, 8750],
  hearts: [
    { x: 150, n: 5 }, { x: 950, n: 4 }, { x: 1650, n: 5 }, { x: 2250, n: 8 },
    { x: 3330, y: 1150, n: 4, dx: 60, arc: 70 }, { x: 3620, n: 3 },
    { x: 5150, n: 5 }, { x: 5850, n: 4 }, { x: 6550, n: 6 }, { x: 7350, n: 4 },
    { x: 7800, n: 8 }, { x: 9400, n: 5 },
    { x: 10020, y: 1260, n: 2, dx: 60, arc: 30 }, { x: 10370, y: 1220, n: 2, dx: 60, arc: 30 },
    { x: 10720, y: 1260, n: 2, dx: 60, arc: 30 }, { x: 11060, y: 1260, n: 2, dx: 60, arc: 30 },
    { x: 11200, n: 3 }, { x: 12000, n: 6 },
  ],
  snakes: [{ x: 1200, range: 220 }, { x: 5150, range: 250 }, { x: 6550, range: 250 }, { x: 7750, range: 200 }, { x: 11950, range: 200 }],
  spiders: [{ x: 2000, top: 900, drop: 380 }, { x: 6350, top: 450, drop: 300 }, { x: 6125, top: 936, drop: 300 }, { x: 12200, top: 850, drop: 340 }],
};

const SUNSET: LevelSpec = {
  theme: { skyTop: 0xffa987, skyBottom: 0xffe3f1, grass: 0x9ccc65, grassEdge: 0x7cb342, dirt: 0xd7a98c, deepDirt: 0xb98b73, pebble: 0x9c6b56, hillTint: 0xffc8b8 },
  width: 14200,
  height: 1800,
  startX: 200,
  goalX: 13900,
  terrain: [
    // Two big half-pipe valleys to swoosh through, then loop 1 at the bottom of the third
    [[-400, 1450], [600, 1450], [1000, 1300], [1300, 1300], [1800, 1600], [2200, 1600], [2700, 1300], [3000, 1300],
      [3500, 1600], [4200, 1600], [4600, 1400], [4900, 1400]],
    // Mushroom tower up to the high route; low route dips down to loop 2
    [[5650, 1420], [6200, 1420], [6700, 1550], [7100, 1550], [7500, 1350], [7800, 1350], [8400, 1600], [9400, 1600],
      [9800, 1350], [10100, 1350]],
    // Last valley with loop 3, then up to the goal
    [[11500, 1350], [11900, 1350], [12300, 1550], [13000, 1550], [13400, 1300], [14200, 1300]],
  ],
  platforms: [
    { x: 5020, y: 1430, w: 200 },
    { x: 5330, y: 1390, w: 220, dy: 80, ms: 2800 },
    // High route
    { x: 6150, y: 1050, w: 300 },
    { x: 6500, y: 900, w: 260 },
    { x: 6850, y: 760, w: 300 },
    { x: 7300, y: 820, w: 300 },
    { x: 7750, y: 900, w: 400 },
    // Second set of holes
    { x: 10220, y: 1380, w: 200 },
    { x: 10560, y: 1330, w: 200, dx: 90, ms: 3000 },
    { x: 10900, y: 1380, w: 200 },
    { x: 11200, y: 1330, w: 200, dy: 70, ms: 2400 },
  ],
  springs: [{ x: 1150 }, { x: 6000 }, { x: 11700, diag: true }],
  boosts: [2000, 3600, 8500, 12350],
  loops: [3750, 8800, 12550],
  hearts: [
    { x: 200, n: 6 }, { x: 1600, n: 6 }, { x: 2300, n: 6 }, { x: 3050, n: 6 }, { x: 4300, n: 5 },
    { x: 4930, y: 1330, n: 2, dx: 60, arc: 30 }, { x: 5240, y: 1300, n: 2, dx: 60, arc: 30 }, { x: 5560, y: 1300, n: 2, dx: 60, arc: 30 },
    { x: 5700, n: 4 }, { x: 6700, n: 8 }, { x: 7550, n: 4 }, { x: 8100, n: 6 }, { x: 9450, n: 5 },
    { x: 10120, y: 1260, n: 2, dx: 60, arc: 30 }, { x: 10780, y: 1250, n: 2, dx: 60, arc: 30 }, { x: 11420, y: 1250, n: 2, dx: 60, arc: 30 },
    { x: 11550, n: 3 }, { x: 13100, n: 6 }, { x: 13450, n: 6 },
  ],
  snakes: [{ x: 700, range: 200 }, { x: 2500, range: 200 }, { x: 4350, range: 200 }, { x: 5750, range: 250 }, { x: 6750, range: 250 },
    { x: 9450, range: 250 }, { x: 11600, range: 200 }, { x: 13500, range: 250 }],
  spiders: [{ x: 3100, top: 900, drop: 350 }, { x: 6650, top: 500, drop: 350 }, { x: 7650, top: 1000, drop: 300 }, { x: 13200, top: 900, drop: 470 }],
};

// ---------- endless levels ----------
// Levels 1 and 2 are the hand-built ones above. From level 3 on, levels are generated from
// building blocks (hills, ramps over holes, loops, a mushroom high route, platform hops…),
// seeded by the level number so each level is always the same. They never run out.
// Backgrounds cycle through THEMES. Her level is remembered on the device (game/progress.ts).

const GEN_LENGTH = 11800; // generated levels keep adding blocks until they're about as long as levels 1–2

const THEMES: Theme[] = [
  MEADOW.theme,
  SUNSET.theme,
  // Forest
  { skyTop: 0x80cbc4, skyBottom: 0xe8f5e9, grass: 0x43a047, grassEdge: 0x2e7d32, dirt: 0x8d6e63, deepDirt: 0x6d4c41, pebble: 0x5d4037, hillTint: 0xa5d6a7, treeTint: 0x9ccc65 },
  // Candy land
  { skyTop: 0xf8bbd0, skyBottom: 0xfff9c4, grass: 0xf48fb1, grassEdge: 0xec407a, dirt: 0xffe0b2, deepDirt: 0xffcc80, pebble: 0xff8a65, hillTint: 0xffc1e3, treeTint: 0xffb3d9 },
  // Snowy
  { skyTop: 0xb3e5fc, skyBottom: 0xffffff, grass: 0xffffff, grassEdge: 0xcfd8dc, dirt: 0x90a4ae, deepDirt: 0x78909c, pebble: 0x607d8b, hillTint: 0xe3f2fd, treeTint: 0xe0f7fa },
  // Desert
  { skyTop: 0xffcc80, skyBottom: 0xfff8e1, grass: 0xffd54f, grassEdge: 0xffb300, dirt: 0xe6b980, deepDirt: 0xd4a373, pebble: 0xb08968, hillTint: 0xffe0b2, treeTint: 0xc5e1a5 },
  // Autumn
  { skyTop: 0xffab91, skyBottom: 0xfff3e0, grass: 0xff8a65, grassEdge: 0xf4511e, dirt: 0xa1887f, deepDirt: 0x8d6e63, pebble: 0x6d4c41, hillTint: 0xffccbc, treeTint: 0xffb74d },
  // Starry night
  { skyTop: 0x1a237e, skyBottom: 0x5c6bc0, grass: 0x66bb6a, grassEdge: 0x388e3c, dirt: 0x6d4c41, deepDirt: 0x4e342e, pebble: 0x3e2723, hillTint: 0x7986cb, treeTint: 0x9fa8da, cloudTint: 0x9fa8da },
];

function levelFor(n: number): LevelSpec {
  if (n === 1) return MEADOW;
  if (n === 2) return SUNSET;
  return generateLevel(n);
}

function generateLevel(n: number): LevelSpec {
  const r = rng(n * 7919 + 13);
  const between = (a: number, b: number) => a + r() * (b - a);
  const clampY = (y: number) => Phaser.Math.Clamp(y, 1180, 1460);
  const lv: LevelSpec = {
    theme: THEMES[(n - 1) % THEMES.length],
    width: 0, height: 1700, startX: 200, goalX: 0,
    terrain: [], platforms: [], springs: [], boosts: [], loops: [], hearts: [{ x: 250, n: 5 }], snakes: [], spiders: [],
  };
  let y = 1350;
  let x = 900;
  let piece: Pt[] = [[-400, y], [x, y]];
  const flat = (len: number) => {
    x += len;
    piece.push([x, y]);
  };
  const goTo = (len: number, ny: number) => {
    x += len;
    y = ny;
    piece.push([x, y]);
  };

  const blocks: Record<string, () => void> = {
    // Two little bumps, maybe a snake.
    hills: () => {
      const x0 = x;
      const base = y;
      goTo(320, base - between(70, 110));
      flat(180);
      goTo(320, clampY(base + between(-60, 80)));
      flat(200);
      lv.hearts.push({ x: x0 + 280, n: 4 });
      if (r() < 0.6) lv.snakes.push({ x: x0 + 640, range: 180 });
    },
    // Swoosh down into a dip with a boost pad, and up the other side.
    halfpipe: () => {
      const x0 = x;
      const base = y;
      goTo(480, Math.min(base + between(140, 190), 1540));
      flat(320);
      lv.boosts.push(x0 + 560);
      lv.hearts.push({ x: x0 + 150, n: 7 });
      goTo(480, clampY(base + between(-80, 40)));
      flat(200);
    },
    // Dip with a boost, a straight ramp, and a jump over a hole.
    rampGap: () => {
      const x0 = x;
      const bottom = Phaser.Math.Clamp(y + 170, 1380, 1540);
      const top = bottom - 260;
      goTo(450, bottom);
      piece.push([x + 250, bottom, 'lin']); // straight ramp from here
      x += 250;
      goTo(400, top);
      lv.boosts.push(x0 + 560);
      lv.hearts.push({ x: x + 20, y: top - 110, n: 4, dx: 60, arc: 70 });
      lv.terrain.push(piece);
      x += 250;
      piece = [[x, y]];
      flat(450);
    },
    // A boost pad and a loop-de-loop.
    loop: () => {
      const x0 = x;
      flat(820);
      lv.boosts.push(x0 + 140);
      lv.loops.push(x0 + 400);
    },
    // A mushroom up to a row of platforms (the high route), with rolling ground below.
    highRoute: () => {
      const x0 = x;
      const base = y;
      flat(350);
      lv.springs.push({ x: x0 + 200 });
      const py = base - 360;
      lv.platforms.push({ x: x0 + 350, y: py, w: 850 });
      lv.platforms.push({ x: x0 + 1350, y: py - 40, w: 300 });
      lv.platforms.push({ x: x0 + 1800, y: py - 80, w: 260, dx: r() < 0.5 ? 100 : 0, ms: 3200 });
      lv.platforms.push({ x: x0 + 2300, y: py - 20, w: 320 });
      goTo(400, base + 90);
      flat(400);
      goTo(400, base);
      flat(300);
      goTo(400, base + 60);
      flat(400);
      lv.hearts.push({ x: x0 + 800, n: 5 });
      lv.snakes.push({ x: x0 + 1500, range: 200 });
    },
    // Hop across a hole on three floating platforms (one moves).
    hops: () => {
      const x0 = x;
      const base = y;
      lv.terrain.push(piece);
      lv.platforms.push({ x: x0 + 120, y: base + 30, w: 220 });
      lv.platforms.push({ x: x0 + 480, y: base - 10, w: 220, dy: 70, ms: 2600 });
      lv.platforms.push({ x: x0 + 840, y: base + 30, w: 200 });
      for (const hx of [20, 370, 720, 1060]) lv.hearts.push({ x: x0 + hx, y: base - 80, n: 2, dx: 60, arc: 30 });
      x = x0 + 1150;
      piece = [[x, base]];
      flat(400);
    },
    // Flat ground with a snake and a dangling spider.
    critters: () => {
      const x0 = x;
      flat(800);
      lv.snakes.push({ x: x0 + 220, range: 200 });
      lv.spiders.push({ x: x0 + 620, top: y - 470, drop: 410 });
      lv.hearts.push({ x: x0 + 80, n: 4 });
    },
    // A tilted mushroom that flings her forward along an arc of hearts.
    fling: () => {
      const x0 = x;
      flat(1150);
      lv.springs.push({ x: x0 + 150, diag: true });
    },
  };

  const names = Object.keys(blocks);
  let last = '';
  while (x < GEN_LENGTH) {
    let name = names[Math.floor(r() * names.length)];
    if (name === last) name = names[(names.indexOf(name) + 1) % names.length]; // no two the same in a row
    blocks[name]();
    flat(150); // a little breather between blocks
    last = name;
  }
  flat(900);
  lv.terrain.push(piece);
  lv.goalX = x - 300;
  lv.width = x;
  return lv;
}

// ---------- terrain maths ----------

interface Sample { y: number; slope: number }

class Terrain {
  constructor(readonly pieces: Pt[][]) {}

  pieceAt(x: number): Pt[] | undefined {
    return this.pieces.find((p) => x >= p[0][0] && x <= p[p.length - 1][0]);
  }

  /** Ground height and slope (dy/dx) at x, or null over a hole. */
  sample(x: number): Sample | null {
    const p = this.pieceAt(x);
    if (!p) return null;
    let i = 0;
    while (i < p.length - 2 && x > p[i + 1][0]) i++;
    const [x0, y0, mode] = p[i];
    const [x1, y1] = p[i + 1];
    const t = (x - x0) / (x1 - x0);
    if (mode === 'lin') return { y: y0 + (y1 - y0) * t, slope: (y1 - y0) / (x1 - x0) };
    return {
      y: y0 + ((y1 - y0) * (1 - Math.cos(Math.PI * t))) / 2,
      slope: ((y1 - y0) * Math.PI * Math.sin(Math.PI * t)) / (2 * (x1 - x0)),
    };
  }
}

/** Tiny seeded random so the scenery looks the same every time. */
function rng(seed: number): () => number {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- runtime objects ----------

type Img = Phaser.GameObjects.Image;
type Mode = 'air' | 'ground' | 'platform' | 'loop';
interface Platform { spec: PlatformSpec; x: number; y: number; prevX: number; prevY: number; vx: number; vy: number; art: Phaser.GameObjects.TileSprite }
interface Spring { img: Img; x: number; y: number; diag: boolean }
interface Loop { ex: number; gy: number; r: number }
interface Baddie {
  kind: 'snake' | 'spider';
  img: Img;
  x0: number;
  range: number; // snakes: patrol width
  top: number; // spiders: where the thread hangs from
  drop: number; // spiders: how far down they dangle
  phase: number;
  active: boolean;
  warned: boolean;
}

const LOOP_R = 180;
const TWO_PI = Math.PI * 2;
const CHUNK = 512;

export class BoingBoingScene extends Phaser.Scene {
  private lv: LevelSpec = MEADOW;
  private levelNo = 1;
  private terrain!: Terrain;
  private art!: Img;
  private kitty!: Img;
  private bubble!: SpeechBubble;
  private chunks: { x: number; g: Phaser.GameObjects.Graphics }[] = [];
  private platforms: Platform[] = [];
  private hearts: Img[] = [];
  private springs: Spring[] = [];
  private boosts: { x: number; img: Img }[] = [];
  private loops: Loop[] = [];
  private baddies: Baddie[] = [];
  private edges: { x: number; warned: boolean }[] = [];
  private goal!: Img;
  private threads!: Phaser.GameObjects.Graphics;
  private clouds!: Phaser.GameObjects.TileSprite;
  private hills!: Phaser.GameObjects.TileSprite;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private setScore!: (n: number) => void;
  private btnLeft!: Img;
  private btnRight!: Img;
  private btnJump!: Img;
  private rightHint?: Phaser.Tweens.Tween;
  private keys?: Record<'left' | 'right' | 'a' | 'd', Phaser.Input.Keyboard.Key>;

  // Boing-Boing's state. (px, py) is where her feet touch the ground.
  private px = 0;
  private py = 0;
  private vx = 0;
  private vy = 0;
  private gs = 0; // speed along the ground
  private mode: Mode = 'air';
  private plat?: Platform;
  private loopRide?: { l: Loop; phi: number; speed: number };
  private angle = 0; // tilt of the ground under her
  private spin = 0;
  private curled = false;
  private facing = 1;
  private jumpsLeft = 2;
  private squash = 0;
  private hurtUntil = 0;
  private stunUntil = 0;
  private springCooldownUntil = 0;
  private boostCooldownUntil = 0;
  private lastInputAt = 0;
  private everPressedRight = false;
  private finished = false;
  private score = 0;
  private camLook = 0;
  private trail: { x: number; y: number }[] = [];
  private kittyHop = { y: 0 };
  private kittyFlip = false;
  private kittyAt = { x: 0, y: 0 }; // where Kitty is, before her little hops
  private saidLoop = false;
  private saidBoost = false;

  constructor() {
    super('BoingBoing');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.levelNo = loadLevel('boing');
    const lv = (this.lv = levelFor(this.levelNo));
    this.chunks = [];
    this.platforms = [];
    this.hearts = [];
    this.springs = [];
    this.boosts = [];
    this.loops = [];
    this.baddies = [];
    this.edges = [];
    this.vx = this.vy = this.gs = 0;
    this.mode = 'air';
    this.plat = undefined;
    this.loopRide = undefined;
    this.angle = this.spin = this.squash = 0;
    this.curled = false;
    this.facing = 1;
    this.jumpsLeft = 2;
    this.hurtUntil = this.stunUntil = this.springCooldownUntil = this.boostCooldownUntil = 0;
    this.lastInputAt = 0;
    this.everPressedRight = false;
    this.finished = false;
    this.score = 0;
    this.camLook = 0;
    this.trail = [];
    this.kittyHop = { y: 0 };
    this.kittyFlip = false;
    this.kittyAt = { x: 0, y: 0 };
    this.saidLoop = this.saidBoost = false;
    this.rightHint = undefined;

    this.terrain = new Terrain(lv.terrain);

    gradientBackground(this, lv.theme.skyTop, lv.theme.skyBottom);
    this.clouds = this.add.tileSprite(0, 30, W, 160, 'clouds').setOrigin(0).setScrollFactor(0).setDepth(-60).setTint(lv.theme.cloudTint ?? 0xffffff);
    this.hills = this.add.tileSprite(0, H - 300, W, 256, 'hills').setOrigin(0).setScrollFactor(0).setDepth(-50).setScale(1, 1.1).setTint(lv.theme.hillTint);
    this.hills.tilePositionY = 1; // stops the hills' bottom row wrapping round as a thin line along their top

    this.buildTerrain();
    this.buildLevel();

    this.dust = this.add
      .particles(0, 0, 'puff', {
        speedX: { min: -160, max: 160 },
        speedY: { min: -70, max: -10 },
        lifespan: 450,
        scale: { start: 0.9, end: 0.2 },
        alpha: { start: 0.8, end: 0 },
        emitting: false,
      })
      .setDepth(11);
    this.threads = this.add.graphics().setDepth(7);

    this.px = lv.startX;
    this.py = this.terrain.sample(lv.startX)!.y - 200;
    this.art = this.add.image(this.px, this.py, 'boing').setDepth(10);
    this.kitty = this.add.image(this.px - 120, this.py, 'kitty').setDepth(9);
    this.kittyAt = { x: this.kitty.x, y: this.kitty.y };
    this.bubble = new SpeechBubble(this);

    this.makeControls();
    addHomeButton(this);
    addBlinking(this, this.art);
    addBlinking(this, this.kitty);
    playMusic('boing');
    this.setScore = addCounter(this, 'heart');

    // Put the camera where she is straight away.
    const cam = this.cameras.main;
    cam.setScroll(this.px - W / 2, this.py - H * 0.55);

    levelBanner(this, this.levelNo, LEVEL_COUNT);
    this.time.delayedCall(1800, () => {
      this.bubble.say(pick(KITTY_LINES.start), 2500);
      if (!this.everPressedRight) this.rightHint = this.pulse(this.btnRight, -1);
    });
  }

  // ---------- building the world ----------

  private buildTerrain(): void {
    const lv = this.lv;
    const th = lv.theme;
    const r = rng(7);
    const bottom = lv.height + 200;
    const minX = lv.terrain[0][0][0];
    const maxX = lv.terrain[lv.terrain.length - 1][lv.terrain[lv.terrain.length - 1].length - 1][0];
    for (let cx = Math.floor(minX / CHUNK) * CHUNK; cx < maxX; cx += CHUNK) {
      const g = this.add.graphics().setDepth(4);
      for (const piece of lv.terrain) {
        const a = Math.max(cx, piece[0][0]);
        const b = Math.min(cx + CHUNK, piece[piece.length - 1][0]);
        if (a >= b) continue;
        const top: Phaser.Math.Vector2[] = [];
        for (let x = a; x < b; x += 16) top.push(new Phaser.Math.Vector2(x, this.terrain.sample(x)!.y));
        top.push(new Phaser.Math.Vector2(b, this.terrain.sample(b)!.y));
        const down = (dy: number) => top.map((p) => new Phaser.Math.Vector2(p.x, p.y + dy));
        // dirt, deeper dirt, then a grassy top
        g.fillStyle(th.dirt).fillPoints([...top, new Phaser.Math.Vector2(b, bottom), new Phaser.Math.Vector2(a, bottom)], true);
        g.fillStyle(th.deepDirt).fillPoints([...down(110), new Phaser.Math.Vector2(b, bottom), new Phaser.Math.Vector2(a, bottom)], true);
        for (let i = 0; i < 10; i++) {
          const x = a + r() * (b - a);
          const y = this.terrain.sample(x)!.y + 40 + r() * 260;
          g.fillStyle(th.pebble, 0.7).fillEllipse(x, y, 10 + r() * 14, 7 + r() * 8);
        }
        g.fillStyle(th.grass).fillPoints([...down(-4), ...down(22).reverse()], true);
        g.lineStyle(4, th.grassEdge).strokePoints(down(22));
        for (let i = 0; i < 6; i++) {
          const x = a + r() * (b - a);
          const y = this.terrain.sample(x)!.y - 6;
          g.fillStyle([0xff8fc8, 0xfff176, 0xffffff, 0xa8d8ff][Math.floor(r() * 4)]).fillCircle(x, y, 6);
          g.fillStyle(0xffd54f).fillCircle(x, y, 2.5);
        }
      }
      this.chunks.push({ x: cx, g });
    }
  }

  private buildLevel(): void {
    const lv = this.lv;
    const ground = (x: number) => this.terrain.sample(x)?.y;

    // Scenery trees (behind everything, not near loops).
    const r = rng(11);
    for (let x = -200; x < lv.width; x += 450 + r() * 450) {
      const y = ground(x);
      if (y === undefined || lv.loops.some((l) => Math.abs(l - x) < 450)) continue;
      this.add.image(x, y + 14, 'tree').setOrigin(0.5, 1).setDepth(2).setScale(0.8 + r() * 0.4).setTint(lv.theme.treeTint ?? 0xffffff);
    }

    // Loops: a corkscrew ring of dirt and grass that she rides around the inside of.
    for (const ex of lv.loops) {
      const l: Loop = { ex, gy: ground(ex)!, r: LOOP_R };
      this.loops.push(l);
      const g = this.add.graphics().setDepth(3);
      const ring = (rad: number) => {
        const pts: Phaser.Math.Vector2[] = [];
        for (let phi = 0; phi <= TWO_PI + 0.001; phi += 0.05) {
          pts.push(new Phaser.Math.Vector2(ex + rad * Math.sin(phi) + (LOOP_SHIFT * phi) / TWO_PI, l.gy - l.r + rad * Math.cos(phi)));
        }
        return pts;
      };
      g.lineStyle(40, lv.theme.dirt).strokePoints(ring(l.r + 20));
      g.lineStyle(12, lv.theme.grass).strokePoints(ring(l.r + 4));
      // Hearts around the loop, collected automatically on the way round.
      for (let i = 1; i <= 8; i++) {
        const phi = (i / 9) * TWO_PI;
        const rr = l.r - BODY_R;
        this.addHeart(ex + rr * Math.sin(phi) + (LOOP_SHIFT * phi) / TWO_PI, l.gy - l.r + rr * Math.cos(phi));
      }
    }

    for (const spec of lv.platforms) {
      const art = this.add.tileSprite(spec.x, spec.y - 2, spec.w, 40, 'grass').setOrigin(0).setDepth(5);
      this.platforms.push({ spec, x: spec.x, y: spec.y, prevX: spec.x, prevY: spec.y, vx: 0, vy: 0, art });
      if (!spec.dx && !spec.dy) {
        const n = Math.floor(spec.w / 80);
        for (let i = 0; i < n; i++) this.addHeart(spec.x + (spec.w / n) * (i + 0.5), spec.y - 60);
      }
    }

    for (const s of lv.springs) {
      const y = ground(s.x)!;
      const img = this.add.image(s.x, y + 4, 'mushroom').setOrigin(0.5, 1).setDepth(6);
      if (s.diag) img.setAngle(35);
      this.springs.push({ img, x: s.x, y, diag: !!s.diag });
      // Bonus hearts along the flight path, so she grabs them on the way.
      if (s.diag) {
        for (let i = 2; i <= 9; i++) {
          const t = i * 0.13;
          this.addHeart(s.x + DIAG_SPRING.vx * t, y - 70 + DIAG_SPRING.vy * t + 0.5 * GRAVITY * t * t);
        }
      } else {
        for (let i = 0; i < 5; i++) this.addHeart(s.x, y - 200 - i * 90);
      }
    }

    for (const x of lv.boosts) {
      const s = this.terrain.sample(x)!;
      const img = this.add.image(x, s.y + 6, 'boostPad').setOrigin(0.5, 1).setDepth(6).setRotation(Math.atan(s.slope));
      this.tweens.add({ targets: img, alpha: { from: 1, to: 0.7 }, duration: 400, yoyo: true, repeat: -1 });
      this.boosts.push({ x, img });
    }

    for (const h of lv.hearts) {
      for (let i = 0; i < h.n; i++) {
        const x = h.x + i * (h.dx ?? 56);
        let y: number | undefined;
        if (h.y === undefined) {
          const gy = ground(x);
          y = gy === undefined ? undefined : gy - 60;
        } else {
          y = h.y + i * (h.dy ?? 0) - (h.arc && h.n > 1 ? Math.sin((i / (h.n - 1)) * Math.PI) * h.arc : 0);
        }
        if (y !== undefined) this.addHeart(x, y);
      }
    }

    for (const s of lv.snakes) {
      const img = this.add.image(s.x, ground(s.x)! - 26, 'snake').setDepth(8);
      this.baddies.push({ kind: 'snake', img, x0: s.x, range: s.range, top: 0, drop: 0, phase: Math.random() * TWO_PI, active: true, warned: false });
    }
    for (const s of lv.spiders) {
      const img = this.add.image(s.x, s.top, 'spider').setDepth(8);
      this.baddies.push({ kind: 'spider', img, x0: s.x, range: 0, top: s.top, drop: s.drop, phase: Math.random() * TWO_PI, active: true, warned: false });
    }

    // Holes coming up: Kitty says "Jump!" near the end of each piece of ground.
    this.edges = lv.terrain.slice(0, -1).map((p) => ({ x: p[p.length - 1][0], warned: false }));

    const gy = ground(lv.goalX)!;
    this.goal = this.add.image(lv.goalX, gy + 10, 'goal').setOrigin(0.5, 1).setDepth(6);
    this.tweens.add({ targets: this.goal, angle: { from: -4, to: 4 }, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
  }

  private addHeart(x: number, y: number): void {
    const h = this.add.image(x, y, 'heart').setDepth(7);
    this.tweens.add({ targets: h, scale: { from: 0.9, to: 1.1 }, duration: 500, yoyo: true, repeat: -1 });
    this.hearts.push(h);
  }

  // ---------- controls ----------

  private makeControls(): void {
    this.btnLeft = this.add.image(100, H - 110, 'btnLeft').setScrollFactor(0).setDepth(1000).setAlpha(0.75);
    this.btnRight = this.add.image(270, H - 110, 'btnRight').setScrollFactor(0).setDepth(1000).setAlpha(0.75);
    this.btnJump = this.add.image(W - 120, H - 120, 'btnJump').setScrollFactor(0).setDepth(1000).setAlpha(0.75);

    const kb = this.input.keyboard;
    if (kb) {
      this.keys = kb.addKeys({ left: 'LEFT', right: 'RIGHT', a: 'A', d: 'D' }) as typeof this.keys;
      for (const k of ['keydown-SPACE', 'keydown-UP', 'keydown-W']) kb.on(k, () => this.jump());
    }
    // The whole right half of the screen is the jump button (below the counter).
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (p.y > 130 && p.x >= W / 2) this.jump();
    });
  }

  /** Which way she's being steered: -1, 0 or 1. Touches anywhere in the left zones count. */
  private readSteer(): number {
    let left = !!(this.keys?.left.isDown || this.keys?.a.isDown);
    let right = !!(this.keys?.right.isDown || this.keys?.d.isDown);
    let jumpDown = false;
    for (const p of this.input.manager.pointers) {
      if (!p.isDown || p.y < 130) continue;
      if (p.x < 185) left = true;
      else if (p.x < 420) right = true;
      else if (p.x >= W / 2) jumpDown = true;
    }
    this.btnLeft.setAlpha(left ? 1 : 0.75);
    this.btnRight.setAlpha(right ? 1 : 0.75);
    this.btnJump.setAlpha(jumpDown ? 1 : 0.75);
    if (left === right) return 0;
    return right ? 1 : -1;
  }

  private pulse(btn: Img, repeat = 3): Phaser.Tweens.Tween {
    this.tweens.killTweensOf(btn);
    btn.setScale(1);
    return this.tweens.add({ targets: btn, scale: 1.2, duration: 380, yoyo: true, repeat, ease: 'Sine.easeInOut', onComplete: () => btn.setScale(1) });
  }

  private jump(): void {
    if (this.mode === 'loop') return;
    if (this.mode === 'ground' || this.mode === 'platform') {
      const th = this.angle;
      const pvx = this.mode === 'platform' ? this.plat!.vx : 0;
      this.vx = this.gs * Math.cos(th) + JUMP_V * Math.sin(th) + pvx;
      this.vy = this.gs * Math.sin(th) - JUMP_V * Math.cos(th);
      this.mode = 'air';
      this.jumpsLeft = 1;
    } else {
      if (this.jumpsLeft <= 0) return;
      this.jumpsLeft--;
      this.vy = -(this.jumpsLeft === 1 ? JUMP_V : DOUBLE_JUMP_V);
      this.dust.explode(5, this.px, this.py);
    }
    this.curled = true;
    boing();
  }

  // ---------- main loop ----------

  update(time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 50) / 1000;
    let steer = this.readSteer();
    if (steer !== 0) {
      this.lastInputAt = time;
      if (steer > 0 && !this.everPressedRight) {
        this.everPressedRight = true;
        this.rightHint?.stop();
        this.btnRight.setScale(1);
      }
    }
    if (time < this.stunUntil) steer = 0;

    this.movePlatforms(time, dt);
    this.moveBaddies(time);

    switch (this.mode) {
      case 'ground': this.stepGround(dt, steer); break;
      case 'platform': this.stepPlatform(dt, steer); break;
      case 'loop': this.stepLoop(dt); break;
      default: this.stepAir(dt, steer);
    }

    // Invisible walls at both ends of the world.
    const minX = this.lv.terrain[0][0][0] + 40;
    const maxX = this.lv.width - 40;
    if (this.px < minX || this.px > maxX) {
      this.px = Phaser.Math.Clamp(this.px, minX, maxX);
      this.gs = this.vx = 0;
    }

    if (steer !== 0) this.facing = steer;
    else if (this.mode !== 'loop') {
      const v = this.mode === 'air' ? this.vx : this.gs;
      if (Math.abs(v) > 40) this.facing = Math.sign(v);
    }

    const speed = this.mode === 'air' ? Math.hypot(this.vx, this.vy) : Math.abs(this.gs);
    if (this.mode === 'ground' || this.mode === 'platform') this.curled = Math.abs(this.gs) > ROLL_SPEED;
    if (this.mode === 'loop') this.curled = false;
    if (this.mode === 'air') this.angle *= Math.pow(0.85, dt * 60);
    this.spin = this.curled ? this.spin + (this.facing * Math.max(speed, 500) * dt) / BODY_R : 0;

    // Squash & stretch, keeping her feet planted.
    this.squash *= Math.pow(0.82, dt * 60);
    const stretch = Phaser.Math.Clamp(1 + (this.mode === 'air' ? this.vy : 0) / -4000, 0.85, 1.15) - 0.3 * this.squash;
    const ux = Math.sin(this.angle);
    const uy = -Math.cos(this.angle);
    const cx = this.px + ux * BODY_R * stretch;
    const cy = this.py + uy * BODY_R * stretch;
    this.art
      .setPosition(cx, cy)
      .setRotation(this.angle + this.spin)
      .setScale(2 - stretch, stretch)
      .setFlipX(this.facing < 0);

    this.touchThings(time, cx, cy);
    if (this.py > this.lv.height + 80) this.rescue();
    if (!this.finished && this.px >= this.lv.goalX) this.finish();
    if (!this.finished && time - this.lastInputAt > HINT_IDLE_MS && speed < 50) {
      this.lastInputAt = time;
      this.bubble.say(pick(KITTY_LINES.thisWay));
      this.pulse(this.btnRight);
    }

    this.followKitty(time, cx, cy);
    this.moveCamera(cx, cy, time);
    this.drawThreads();
  }

  // ---------- movement ----------

  private run(dt: number, steer: number): void {
    const gs = this.gs;
    if (steer === 0) {
      const f = FRICTION * dt;
      this.gs = Math.abs(gs) <= f ? 0 : gs - Math.sign(gs) * f;
    } else if (gs * steer < 0) {
      this.gs += steer * BRAKE * dt;
    } else if (Math.abs(gs) < RUN_MAX) {
      this.gs = steer * Math.min(RUN_MAX, Math.abs(gs) + RUN_ACCEL * dt);
    }
    this.gs = Phaser.Math.Clamp(this.gs, -MAX_SPEED, MAX_SPEED);
  }

  private stepGround(dt: number, steer: number): void {
    const s = this.terrain.sample(this.px);
    if (!s) return this.leaveGround(0);
    const th = Math.atan(s.slope);
    this.gs += SLOPE_PULL * Math.sin(th) * dt; // downhill speeds up, uphill slows down
    this.run(dt, steer);
    const prevX = this.px;
    this.px += this.gs * Math.cos(th) * dt;
    if (this.gs > 0) {
      for (const l of this.loops) {
        if (prevX < l.ex && this.px >= l.ex) return this.startLoop(l);
      }
    }
    const ns = this.terrain.sample(this.px);
    if (!ns) return this.leaveGround(th);
    this.py = ns.y;
    this.angle = Math.atan(ns.slope);
  }

  private leaveGround(th: number): void {
    this.vx = this.gs * Math.cos(th);
    this.vy = this.gs * Math.sin(th);
    this.mode = 'air';
  }

  private stepPlatform(dt: number, steer: number): void {
    const p = this.plat!;
    this.run(dt, steer);
    this.px += this.gs * dt + (p.x - p.prevX);
    this.py = p.y;
    this.angle = 0;
    if (this.px < p.x - 8 || this.px > p.x + p.spec.w + 8) {
      this.mode = 'air';
      this.vx = this.gs + p.vx;
      this.vy = Math.max(0, p.vy);
    }
  }

  private stepAir(dt: number, steer: number): void {
    if (steer > 0 && this.vx < RUN_MAX) this.vx = Math.min(RUN_MAX, this.vx + AIR_ACCEL * dt);
    if (steer < 0 && this.vx > -RUN_MAX) this.vx = Math.max(-RUN_MAX, this.vx - AIR_ACCEL * dt);
    this.vx = Phaser.Math.Clamp(this.vx, -MAX_SPEED, MAX_SPEED);
    this.vy = Math.min(MAX_FALL, this.vy + GRAVITY * dt);

    const prevY = this.py;
    let nx = this.px + this.vx * dt;
    let s = this.terrain.sample(nx);
    if (s && this.py - s.y > 40) {
      // Flew into the side of a piece of ground: stop, like a wall.
      nx = this.px;
      this.vx = 0;
      s = this.terrain.sample(nx);
    }
    this.px = nx;
    this.py += this.vy * dt;

    if (this.vy >= 0) {
      for (const p of this.platforms) {
        if (this.px >= p.x - 6 && this.px <= p.x + p.spec.w + 6 && prevY <= p.prevY + 2 && this.py >= p.y && (!s || p.y < s.y)) {
          this.mode = 'platform';
          this.plat = p;
          this.gs = this.vx - p.vx;
          this.land(this.vy);
          this.py = p.y;
          return;
        }
      }
    }
    if (s && this.py >= s.y) {
      const th = Math.atan(s.slope);
      this.gs = this.vx * Math.cos(th) + this.vy * Math.sin(th);
      this.angle = th;
      this.mode = 'ground';
      this.land(this.vy);
      this.py = s.y;
    }
  }

  private land(vy: number): void {
    this.jumpsLeft = 2;
    this.curled = false;
    if (vy > 300) {
      this.squash = Phaser.Math.Clamp(vy / 1000, 0.4, 1);
      this.dust.explode(8, this.px, this.py);
    }
  }

  private startLoop(l: Loop): void {
    this.mode = 'loop';
    this.loopRide = { l, phi: 0, speed: Math.max(this.gs, LOOP_MIN_SPEED) };
    whee();
    if (!this.saidLoop || Math.random() < 0.5) this.bubble.say(pick(KITTY_LINES.loop));
    this.saidLoop = true;
  }

  private stepLoop(dt: number): void {
    const ride = this.loopRide!;
    const { l } = ride;
    ride.phi += (ride.speed / l.r) * dt;
    if (ride.phi >= TWO_PI) {
      this.mode = 'ground';
      this.px = l.ex + LOOP_SHIFT;
      this.py = l.gy;
      this.gs = ride.speed;
      this.angle = 0;
      return;
    }
    this.px = l.ex + l.r * Math.sin(ride.phi) + (LOOP_SHIFT * ride.phi) / TWO_PI;
    this.py = l.gy - l.r + l.r * Math.cos(ride.phi);
    this.angle = -ride.phi;
  }

  private movePlatforms(time: number, dt: number): void {
    for (const p of this.platforms) {
      p.prevX = p.x;
      p.prevY = p.y;
      const { spec } = p;
      if (!spec.dx && !spec.dy) continue;
      const w = Math.sin((time / (spec.ms ?? 3000)) * TWO_PI);
      p.x = spec.x + (spec.dx ?? 0) * w;
      p.y = spec.y + (spec.dy ?? 0) * w;
      p.vx = (p.x - p.prevX) / dt;
      p.vy = (p.y - p.prevY) / dt;
      p.art.setPosition(p.x, p.y - 2);
    }
  }

  private moveBaddies(time: number): void {
    for (const b of this.baddies) {
      if (!b.active) continue;
      if (b.kind === 'snake') {
        const a = (time / 3200) * TWO_PI + b.phase;
        const x = b.x0 + b.range * (0.5 - 0.5 * Math.cos(a));
        const s = this.terrain.sample(x);
        if (!s) continue;
        b.img.setPosition(x, s.y - 26).setRotation(Math.atan(s.slope)).setFlipX(Math.sin(a) > 0);
      } else {
        const a = (time / 2800) * TWO_PI + b.phase;
        b.img.setPosition(b.x0, b.top + b.drop * (0.5 - 0.5 * Math.cos(a))).setAngle(Math.sin(time / 120) * 6);
      }
    }
  }

  // ---------- things she can touch ----------

  private touchThings(time: number, cx: number, cy: number): void {
    // Hearts
    for (const h of this.hearts) {
      if (h.active && Math.abs(h.x - cx) < 52 && Math.abs(h.y - cy) < 52) this.collectHeart(h);
    }

    // Mushrooms
    if (this.mode !== 'loop' && time > this.springCooldownUntil) {
      for (const s of this.springs) {
        if (Math.abs(s.x - cx) < 60 && Math.abs(s.y - 30 - cy) < 70 && (this.mode !== 'air' || this.vy > -200)) {
          this.launch(s, time);
          break;
        }
      }
    }

    // Boost pads
    if (this.mode === 'ground' && time > this.boostCooldownUntil) {
      for (const b of this.boosts) {
        if (Math.abs(b.x - this.px) < 50) {
          this.boostCooldownUntil = time + 300;
          this.gs = Math.max(this.gs, BOOST_SPEED);
          this.facing = 1;
          zoom();
          sparkleBurst(this, b.x, b.img.y - 10, 0xffd54f);
          if (!this.saidBoost || Math.random() < 0.3) this.bubble.say(pick(KITTY_LINES.boost));
          this.saidBoost = true;
        }
      }
    }

    // Baddies
    for (const b of this.baddies) {
      if (!b.active) continue;
      const hit = b.kind === 'snake'
        ? Math.abs(b.img.x - cx) < 66 && Math.abs(b.img.y - cy) < 52
        : Math.hypot(b.img.x - cx, b.img.y - cy) < 62;
      if (!hit) continue;
      const attacking = this.mode === 'air' || this.mode === 'loop' || Math.abs(this.gs) > ROLL_SPEED;
      if (attacking) this.bop(b);
      else if (time > this.hurtUntil) this.bump(b, time, cx);
    }

    // Kitty warns about baddies and holes ahead.
    if (this.finished) return;
    for (const b of this.baddies) {
      if (!b.active || b.warned) continue;
      const dx = b.img.x - cx;
      if (Math.abs(dx) > 620 || Math.abs(b.img.y - cy) > 420 || Math.sign(dx) !== this.facing) continue;
      b.warned = true;
      if (b.kind === 'snake') hiss();
      else skitter();
      if (Math.random() < SHOO_CHANCE) {
        this.bubble.say(pick(KITTY_LINES.shoo));
        this.shoo(b);
      } else {
        this.bubble.say(pick(b.kind === 'snake' ? KITTY_LINES.snakeAhead : KITTY_LINES.spiderAhead));
        this.pulse(this.btnJump);
      }
    }
    if (this.mode === 'ground' && this.gs > 0) {
      for (const e of this.edges) {
        if (!e.warned && e.x - this.px > 0 && e.x - this.px < 280) {
          e.warned = true;
          this.bubble.say(pick(KITTY_LINES.jumpGap));
          this.pulse(this.btnJump);
        }
      }
    }
  }

  private launch(s: Spring, time: number): void {
    this.springCooldownUntil = time + 400;
    const vx = this.mode === 'air' ? this.vx : this.gs * Math.cos(this.angle);
    if (s.diag) {
      this.vx = DIAG_SPRING.vx;
      this.vy = DIAG_SPRING.vy;
      this.facing = 1;
    } else {
      this.vx = Phaser.Math.Clamp(vx, -SPRING_MAX_VX, SPRING_MAX_VX);
      this.vy = -SPRING_V;
    }
    this.mode = 'air';
    this.jumpsLeft = 1;
    this.curled = true;
    this.squash = 0.8;
    bigBoing();
    sparkleBurst(this, s.x, s.y - 40, 0xff5a5f);
    const sx = s.img.scaleX;
    this.tweens.add({ targets: s.img, scaleY: { from: 0.55, to: 1 }, scaleX: { from: sx * 1.25, to: sx }, duration: 450, ease: 'Elastic.easeOut' });
    this.bubble.say(pick(KITTY_LINES.mushroom));
  }

  private collectHeart(h: Img): void {
    sparkleBurst(this, h.x, h.y, 0xff8fc8);
    h.destroy();
    ding();
    this.addScore(1);
  }

  private addScore(n: number): void {
    for (let i = 0; i < n; i++) {
      this.score++;
      if (this.score % 15 === 0) {
        yay();
        this.celebrate();
        this.bubble.say(pick(Math.random() < 0.5 ? KITTY_LINES.cheer : KITTY_LINES.milestone));
        floatText(this, this.art.x, this.art.y - 80, `${this.score}!`, 56, '#ffeb3b');
      }
    }
    this.setScore(this.score);
  }

  /** Jumped on (or zoomed into) a baddie: it gets dizzy and tumbles away. */
  private bop(b: Baddie): void {
    b.active = false;
    if (b.kind === 'snake') hiss();
    else skitter();
    pop();
    sparkleBurst(this, b.img.x, b.img.y, 0xfff176);
    floatText(this, b.img.x, b.img.y - 40, 'Bop!', 44, '#fff176');
    this.tweens.add({
      targets: b.img,
      y: b.img.y - 220,
      x: b.img.x + this.facing * 160,
      angle: 720,
      scale: 0.4,
      alpha: 0,
      duration: 900,
      ease: 'Cubic.easeOut',
      onComplete: () => b.img.setVisible(false),
    });
    if (this.mode === 'air') {
      this.vy = -BOP_BOUNCE;
      this.jumpsLeft = 1;
    }
    if (Math.random() < 0.5) this.bubble.say(pick(KITTY_LINES.bop));
    this.addScore(1);
  }

  /** Walked into a baddie: a gentle bump backwards. Nothing is lost. */
  private bump(b: Baddie, time: number, cx: number): void {
    this.hurtUntil = time + 1500;
    this.stunUntil = time + 400;
    this.mode = 'air';
    this.vx = (cx < b.img.x ? -1 : 1) * 320;
    this.vy = -520;
    this.jumpsLeft = 1;
    bonk();
    if (b.kind === 'snake') hiss();
    else skitter();
    this.bubble.say(pick(KITTY_LINES.oops));
    this.tweens.add({ targets: this.art, alpha: 0.3, duration: 120, yoyo: true, repeat: 5, onComplete: () => this.art.setAlpha(1) });
  }

  private shoo(b: Baddie): void {
    b.active = false;
    this.tweens.add({ targets: b.img, x: b.img.x + 300, y: b.img.y - 500, angle: 360, alpha: 0, duration: 900, delay: 350, ease: 'Cubic.easeIn', onComplete: () => b.img.setVisible(false) });
  }

  /** Fell down a hole: Kitty Cat catches her and pops her onto the next ground. */
  private rescue(): void {
    const pieces = this.lv.terrain;
    const next = pieces.find((p) => p[0][0] > this.px - 40) ?? pieces[pieces.length - 1];
    const x = Math.min(next[0][0] + 90, next[next.length - 1][0] - 90);
    this.px = x;
    this.py = this.terrain.sample(x)!.y - 260;
    this.vx = this.vy = this.gs = 0;
    this.mode = 'air';
    this.jumpsLeft = 2;
    this.hurtUntil = this.time.now + 1200;
    this.trail = [];
    this.kittyAt = { x: x - 70, y: this.py - 40 };
    this.bubble.say(pick(KITTY_LINES.oops));
    sparkleBurst(this, x, this.py - 40, 0xa8d8ff);
    boing();
  }

  private celebrate(): void {
    this.tweens.add({ targets: this.kittyHop, y: -90, duration: 260, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.kitty, angle: { from: 0, to: -360 }, duration: 520, delay: 520, ease: 'Cubic.easeOut' });
    sparkleBurst(this, this.kitty.x, this.kitty.y, 0xa8d8ff);
  }

  /** Reached the heart balloon: confetti and cheering, then tracing a word before the next level. */
  private finish(): void {
    this.finished = true;
    const lv = this.lv;
    yay();
    this.time.delayedCall(500, () => yay());
    this.celebrate();
    this.bubble.say(pick(KITTY_LINES.goal), 3000);
    const colors = [0xff8fc8, 0xfff176, 0xa8d8ff, 0x81c784, 0xffb74d];
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 180, () =>
        sparkleBurst(this, this.goal.x + Phaser.Math.Between(-180, 180), this.goal.y - Phaser.Math.Between(120, 360), colors[i % colors.length]),
      );
    }
    this.tweens.killTweensOf(this.goal);
    this.tweens.add({ targets: this.goal, y: this.goal.y - 700, angle: 8, duration: 4000, ease: 'Sine.easeIn' });
    floatText(this, this.goal.x, this.goal.y - 380, '♥ ' + this.score, 64, '#ff4f8b');
    if (this.levelNo === LEVEL_COUNT) this.allLevelsDone();

    // Then: trace a word, and on to the next level (after the last level, back to level 1).
    this.time.delayedCall(2600, () => {
      saveLevel('boing', this.levelNo + 1);
      this.scene.launch('Trace', { word: wordForLevel(this.levelNo), hero: 'boing', returnTo: 'BoingBoing', top: lv.theme.skyTop, bottom: lv.theme.skyBottom });
      this.scene.pause();
    });
  }

  /** She finished every level: a bigger party. */
  private allLevelsDone(): void {
    const cam = this.cameras.main;
    const t = this.add.text(W / 2, H / 2 - 120, `All ${LEVEL_COUNT} levels!`, textStyle(76, '#fff176')).setOrigin(0.5).setScrollFactor(0).setDepth(1500).setScale(0);
    this.tweens.add({ targets: t, scale: 1, duration: 500, ease: 'Back.easeOut' });
    for (let i = 0; i < 16; i++) {
      this.time.delayedCall(i * 120, () => sparkleBurst(this, cam.scrollX + Phaser.Math.Between(100, W - 100), cam.scrollY + Phaser.Math.Between(80, H - 200), [0xff8fc8, 0xfff176, 0xa8d8ff, 0x81c784][i % 4]));
    }
    this.time.delayedCall(900, () => yay());
  }

  // ---------- Kitty, camera, scenery ----------

  private followKitty(time: number, cx: number, cy: number): void {
    // Kitty Cat runs along Boing-Boing's exact path a moment behind — loops included.
    this.trail.push({ x: cx - this.facing * 30, y: cy - 10 });
    if (this.trail.length > KITTY_LAG) this.trail.shift();
    const target = this.trail[0];
    const f = this.kittyAt;
    const prevX = f.x;
    const k = Math.hypot(target.x - f.x, target.y - f.y) > 700 ? 1 : 0.3; // too far behind: catch up at once
    f.x = Phaser.Math.Linear(f.x, target.x, k);
    f.y = Phaser.Math.Linear(f.y, target.y, k);
    const moving = Math.abs(f.x - prevX) > 0.5;
    if (moving) this.kittyFlip = f.x < prevX;
    const hop = moving ? Math.abs(Math.sin(time / 130)) * 14 : 0;
    this.kitty.setPosition(f.x, f.y - hop + this.kittyHop.y).setFlipX(this.kittyFlip);
    const cam = this.cameras.main;
    this.bubble.setPosition(
      Phaser.Math.Clamp(this.kitty.x + 40, cam.scrollX + 170, cam.scrollX + W - 170),
      Phaser.Math.Clamp(this.kitty.y - 80, cam.scrollY + 150, cam.scrollY + H - 200),
    );
  }

  private moveCamera(cx: number, cy: number, time: number): void {
    const cam = this.cameras.main;
    const v = this.mode === 'air' ? this.vx : this.mode === 'loop' ? 0 : this.gs;
    this.camLook = Phaser.Math.Linear(this.camLook, Phaser.Math.Clamp(v * 0.35, -260, 260), 0.04);
    const tx = Phaser.Math.Clamp(cx + this.camLook - W / 2, this.lv.terrain[0][0][0], this.lv.width - W);
    const ty = Phaser.Math.Clamp(cy - H * 0.55, 0, this.lv.height - H);
    cam.setScroll(Phaser.Math.Linear(cam.scrollX, tx, 0.2), Phaser.Math.Linear(cam.scrollY, ty, 0.12));

    this.clouds.tilePositionX = cam.scrollX * 0.1 + time * 0.01;
    this.hills.tilePositionX = cam.scrollX * 0.3;
    this.hills.y = H - 300 - (cam.scrollY - (this.lv.height - H)) * 0.25;

    // Only draw the bits of ground that are on screen.
    for (const c of this.chunks) c.g.setVisible(c.x + CHUNK > cam.scrollX - 64 && c.x < cam.scrollX + W + 64);
  }

  private drawThreads(): void {
    this.threads.clear().lineStyle(2, 0x555555, 0.7);
    for (const b of this.baddies) {
      if (b.kind === 'spider' && b.active) this.threads.lineBetween(b.x0, b.top - 600, b.x0, b.img.y - 20);
    }
  }
}

import Phaser from 'phaser';
import { ding, hiss, bonk, swish, splash, yay, pop, blow } from '../audio/sfx';
import { pick } from '../game/characters';
import { loadLevel, saveLevel, LEVEL_COUNT } from '../game/progress';
import { wordForLevel } from '../game/letters';
import { playMusic } from '../audio/music';
import { W, H, levelBanner, textStyle, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, gradientBackground } from '../game/ui';

// Dumpling's Dive: a side-scrolling swim through hand-built seas, with rock islands
// that split the water into little upper and lower paths (and caves with rock ceilings).
// Hold anywhere = swim up, let go = gently sink. That's the only control.
//  • Rocks are soft: they nudge her into the nearest open path. She can never get stuck.
//  • Touch the sand → she scoops a coral onto her snoot and blows it forward; it collects
//    any rings and shrimp it flies through.
//  • Leap out of the water (swim up fast at the surface) → flip → after splashing down she
//    blows a water ring forward that collects things too.
//  • Sea-snakes hiss and give a gentle bump. A treasure chest ends each level.

// ---------- tunables ----------
const SURFACE_Y = 150; // water line; sky above
const SCROLL_SPEED = 230; // how fast the sea goes by
const DUMPLING_X = 280; // where Dumpling sits on the screen
const SWIM_ACCEL = 1400; // holding = swim up this hard
const SINK_GRAVITY = 500; // letting go = sink this gently
const WATER_DRAG = 200;
const SWIM_MAX_SPEED = 380;
const LEAP_MIN_SPEED = 250; // rising faster than this at the surface = leap out
const LEAP_VELOCITY = 500;
const AIR_GRAVITY = 1400;
const BODY_R = 26; // half of Dumpling's height, for bumping into rocks and sand
const CORAL_SPEED = 560; // how fast a blown coral / water ring flies (on top of the scrolling)
const BLOW_DELAY_MS = 350; // coral sits on her snoot this long before she blows it
const SCOOP_COOLDOWN_MS = 900;
const CORAL_SPACING = 170; // corals on the sand, so there's always one near
const CORAL_REGROW_MS = 5000;
const NEXT_LEVEL_MS = 3200; // after opening the treasure chest
const CHEST_SCREEN_X = 760; // where the chest is on screen when the sea stops
const LEAP_LINES = ['Splash!', 'Wheee!', 'Flip!', 'Ta-da!'];

// ---------- levels ----------
// Everything is in world pixels: x along the dive, y down the screen (720 tall).
// floor: sand height (smooth curve through the points).
// caves: rock ceilings; each is a list of points that starts and ends at SURFACE_Y.
// islands: rock blobs that split the water; each point is [x, top, bottom].
// Always leave at least ~110px of open water at every x so she can get through.
// The sea stops with the chest on screen, so keep rings/shrimp before goalX - 480.

type P = [number, number];
type IP = [number, number, number];
interface RingTrail { x: number; y: number; n: number; dx?: number; amp?: number } // amp = wavy trail
interface DiveTheme { waterTop: number; waterBottom: number; rock: number; rockLight: number; rockDark: number; sand: number; sandDark: number; skyTop?: number; skyBottom?: number }
interface DiveLevel {
  theme: DiveTheme;
  goalX: number; // treasure chest
  floor: P[];
  caves: P[][];
  islands: IP[][];
  rings: RingTrail[];
  shrimp: P[];
  snakes: { x: number; y: number; bob: number }[];
}

const CORAL_REEF: DiveLevel = {
  theme: { waterTop: 0x4fc3f7, waterBottom: 0x01579b, rock: 0x8d7b9c, rockLight: 0xb3a3c2, rockDark: 0x6b5a7a, sand: 0xffe0b2, sandDark: 0xf0c890 },
  goalX: 9500,
  floor: [[-400, 650], [1000, 650], [1300, 610], [1500, 650], [3300, 650], [3700, 560], [4100, 560], [4400, 650], [6500, 650], [6900, 600], [7200, 650], [11000, 650]],
  caves: [[[4400, SURFACE_Y], [4700, 260], [6100, 260], [6400, SURFACE_Y]]],
  islands: [
    [[1600, 400, 400], [1850, 330, 470], [2800, 330, 470], [3050, 400, 400]], // split: surface path / sandy path
    [[5000, 445, 445], [5200, 390, 500], [5800, 390, 500], [6000, 445, 445]], // inside the cave
    [[7500, 340, 340], [7700, 280, 400], [8300, 280, 400], [8500, 340, 340]],
  ],
  rings: [
    { x: 500, y: 400, n: 5 }, { x: 1100, y: 350, n: 3 },
    { x: 1900, y: 240, n: 8 }, // upper path
    { x: 3300, y: 300, n: 5, amp: 60 }, { x: 3600, y: 460, n: 4 },
    { x: 4600, y: 420, n: 3 }, { x: 5250, y: 325, n: 5 }, // cave, upper tunnel
    { x: 6650, y: 100, n: 3, dx: 90 }, // up in the air — leap for these!
    { x: 7000, y: 230, n: 3 }, { x: 7750, y: 215, n: 5 }, { x: 8650, y: 400, n: 4 },
  ],
  shrimp: [[900, 500], [2000, 560], [2400, 580], [2700, 560], [3900, 480], [5300, 575], [5600, 575], [6900, 540], [7800, 520], [8150, 600]],
  snakes: [{ x: 3800, y: 300, bob: 60 }, { x: 6800, y: 450, bob: 60 }, { x: 8000, y: 470, bob: 50 }],
};

const SUNKEN_CAVE: DiveLevel = {
  theme: { waterTop: 0x3f8fd6, waterBottom: 0x1a237e, rock: 0x6d5f8d, rockLight: 0x9585b5, rockDark: 0x4e4268, sand: 0xe6cfa8, sandDark: 0xcdb183 },
  goalX: 9900,
  floor: [[-400, 650], [1400, 650], [1700, 600], [2400, 600], [2700, 650], [6800, 650], [7100, 580], [7500, 580], [7800, 650], [11000, 650]],
  caves: [
    [[1200, SURFACE_Y], [1500, 280], [2600, 280], [2900, SURFACE_Y]],
    [[4800, SURFACE_Y], [5100, 250], [6500, 250], [6800, SURFACE_Y]],
  ],
  islands: [
    // Two islands stacked: three paths to choose from
    [[3100, 300, 300], [3300, 270, 330], [4300, 270, 330], [4500, 300, 300]],
    [[3100, 500, 500], [3300, 450, 530], [4300, 450, 530], [4500, 500, 500]],
    [[8000, 380, 380], [8200, 300, 460], [8800, 300, 460], [9000, 380, 380]],
  ],
  rings: [
    { x: 500, y: 380, n: 5 }, { x: 1300, y: 440, n: 4 },
    { x: 3350, y: 210, n: 9 }, // top path
    { x: 4600, y: 400, n: 3 },
    { x: 5200, y: 420, n: 12, dx: 105, amp: 110 }, // wiggly trail through the big cave
    { x: 6950, y: 100, n: 3, dx: 90 }, { x: 7250, y: 240, n: 3 },
    { x: 8250, y: 225, n: 5 }, { x: 9100, y: 400, n: 3 },
  ],
  shrimp: [[1900, 520], [2300, 350], [3500, 390], [3900, 390], [4200, 390], [3700, 590], [6900, 520], [8400, 560], [8600, 560]],
  snakes: [{ x: 2100, y: 330, bob: 30 }, { x: 7600, y: 300, bob: 60 }],
};

// ---------- endless levels ----------
// Levels 1 and 2 are the hand-built ones above. From level 3 on, levels are generated from
// building blocks (rock splits, caves, three-way paths, dunes, leap rings, snakes), seeded by
// the level number so each level is always the same. They never run out. Backgrounds cycle
// through DIVE_THEMES. Her level is remembered on the device (game/progress.ts).

const GEN_LENGTH = 8700; // generated levels keep adding blocks until they're about as long as levels 1–2

const DIVE_THEMES: DiveTheme[] = [
  CORAL_REEF.theme,
  SUNKEN_CAVE.theme,
  // Kelp forest
  { waterTop: 0x4db6ac, waterBottom: 0x00463c, rock: 0x6d7f6a, rockLight: 0x95a792, rockDark: 0x4b5a49, sand: 0xd7ccc8, sandDark: 0xbcaaa4 },
  // Sunset sea
  { waterTop: 0xff8a80, waterBottom: 0x4a148c, rock: 0x8d6e63, rockLight: 0xbcaaa4, rockDark: 0x5d4037, sand: 0xffe0b2, sandDark: 0xffcc80, skyTop: 0xffab91, skyBottom: 0xfff3e0 },
  // Arctic
  { waterTop: 0xb3e5fc, waterBottom: 0x0277bd, rock: 0xe3f2fd, rockLight: 0xffffff, rockDark: 0xb0bec5, sand: 0xffffff, sandDark: 0xe0e0e0, skyTop: 0xe1f5fe, skyBottom: 0xffffff },
  // Glow night
  { waterTop: 0x3949ab, waterBottom: 0x0d1b2a, rock: 0x455a64, rockLight: 0x78909c, rockDark: 0x263238, sand: 0x90a4ae, sandDark: 0x78909c, skyTop: 0x1a237e, skyBottom: 0x5c6bc0 },
];

function levelFor(n: number): DiveLevel {
  if (n === 1) return CORAL_REEF;
  if (n === 2) return SUNKEN_CAVE;
  return generateDive(n);
}

function generateDive(n: number): DiveLevel {
  const r = rng(n * 104729 + 7);
  const between = (a: number, b: number) => a + r() * (b - a);
  const lv: DiveLevel = {
    theme: DIVE_THEMES[(n - 1) % DIVE_THEMES.length],
    goalX: 0,
    floor: [[-400, 650]],
    caves: [],
    islands: [],
    rings: [{ x: 500, y: 380, n: 4 }],
    shrimp: [],
    snakes: [],
  };
  let x = 1000;
  // Every block keeps at least ~120px of open water at every x (see CORAL_REEF's rules).
  const blocks: Record<string, () => void> = {
    // Open water with a wavy line of rings.
    wave: () => {
      lv.rings.push({ x: x + 100, y: between(320, 450), n: 7, amp: 70 });
      lv.shrimp.push([x + 450, 600]);
      x += 900;
    },
    // A rock splits the water: rings up top, shrimp down below.
    split: () => {
      const t = between(300, 340);
      const b = t + between(120, 150);
      const m = (t + b) / 2;
      lv.islands.push([[x + 100, m, m], [x + 300, t, b], [x + 1000, t, b], [x + 1200, m, m]]);
      lv.rings.push({ x: x + 330, y: (150 + t) / 2 + 8, n: 6, dx: 105 });
      lv.shrimp.push([x + 500, (b + 650) / 2], [x + 850, (b + 650) / 2]);
      x += 1300;
    },
    // Two rocks: three paths to choose from.
    triple: () => {
      lv.islands.push([[x + 100, 300, 300], [x + 300, 270, 330], [x + 1100, 270, 330], [x + 1300, 300, 300]]);
      lv.islands.push([[x + 100, 500, 500], [x + 300, 450, 530], [x + 1100, 450, 530], [x + 1300, 500, 500]]);
      lv.rings.push({ x: x + 330, y: 390, n: 7 });
      lv.shrimp.push([x + 600, 210], [x + 850, 590]);
      x += 1400;
    },
    // A cave with a wiggly trail of rings.
    cave: () => {
      const c = between(240, 280);
      lv.caves.push([[x, SURFACE_Y], [x + 300, c], [x + 1300, c], [x + 1600, SURFACE_Y]]);
      lv.rings.push({ x: x + 350, y: (c + 650) / 2, n: 9, dx: 105, amp: 80 });
      x += 1700;
    },
    // The sand rises into a dune (coral time!) with a snake up high.
    dunes: () => {
      lv.floor.push([x, 650], [x + 300, 570], [x + 800, 570], [x + 1100, 650]);
      lv.rings.push({ x: x + 250, y: 470, n: 5 });
      lv.snakes.push({ x: x + 650, y: 270, bob: 50 });
      x += 1200;
    },
    // Rings up in the air: leap out of the water for them.
    leap: () => {
      lv.rings.push({ x: x + 150, y: 100, n: 3, dx: 90 }, { x: x + 600, y: 230, n: 3 });
      x += 1000;
    },
    // A snake on one side, rings on the other.
    snake: () => {
      const low = r() < 0.5;
      lv.snakes.push({ x: x + 450, y: low ? 560 : 270, bob: 50 });
      lv.rings.push({ x: x + 150, y: low ? 300 : 480, n: 6 });
      x += 900;
    },
  };
  const names = Object.keys(blocks);
  let last = '';
  while (x < GEN_LENGTH) {
    let name = names[Math.floor(r() * names.length)];
    if (name === last) name = names[(names.indexOf(name) + 1) % names.length];
    blocks[name]();
    last = name;
  }
  lv.goalX = x + 700; // the sea stops with the chest on screen; everything above ends before goalX - 480
  lv.floor.push([x + 3000, 650]);
  return lv;
}

// ---------- geometry ----------

/** Smooth (cosine) curve through points; flat beyond the ends. */
function curveAt(pts: P[], x: number): number {
  if (x <= pts[0][0]) return pts[0][1];
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[i + 1];
    if (x <= x1) return y0 + ((y1 - y0) * (1 - Math.cos(Math.PI * ((x - x0) / (x1 - x0))))) / 2;
  }
  return pts[pts.length - 1][1];
}

function islandAt(isl: IP[], x: number): [number, number] | null {
  if (x < isl[0][0] || x > isl[isl.length - 1][0]) return null;
  return [curveAt(isl.map(([px, t]) => [px, t]), x), curveAt(isl.map(([px, , b]) => [px, b]), x)];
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

type Img = Phaser.GameObjects.Image;
interface Ring { back: Img; front: Img; done: boolean }
interface Snake { img: Img; hissed: boolean }
interface Shot { img: Img; kind: 'coral' | 'water'; age: number }
interface Coral { img: Img; x: number }

const CHUNK = 512;

export class DumplingScene extends Phaser.Scene {
  private lv: DiveLevel = CORAL_REEF;
  private levelNo = 1;
  private dumpling!: Img;
  private carried!: Img; // coral balanced on her snoot
  private rings: Ring[] = [];
  private shrimp: Img[] = [];
  private snakes: Snake[] = [];
  private corals: Coral[] = [];
  private shots: Shot[] = [];
  private chunks: { x: number; g: Phaser.GameObjects.Graphics }[] = [];
  private waves: Phaser.GameObjects.TileSprite[] = [];
  private chest!: Img;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private splashes!: Phaser.GameObjects.Particles.ParticleEmitter;
  private setScore!: (n: number) => void;

  private dist = 0; // how far the sea has scrolled
  private y = 0;
  private vy = 0;
  private score = 0;
  private hurtUntil = 0;
  private holding = false;
  private airborne = false;
  private leapCooldownUntil = 0;
  private flip?: Phaser.Tweens.Tween;
  private scoopCooldownUntil = 0;
  private carrying = false;
  private lastRockBoopAt = 0;
  private toldCoral = false;
  private finished = false;

  constructor() {
    super('Dumpling');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.levelNo = loadLevel('dumpling');
    const lv = (this.lv = levelFor(this.levelNo));
    this.rings = [];
    this.shrimp = [];
    this.snakes = [];
    this.corals = [];
    this.shots = [];
    this.chunks = [];
    this.waves = [];
    this.dist = 0;
    this.y = 400;
    this.vy = 0;
    this.score = 0;
    this.hurtUntil = 0;
    this.holding = false;
    this.airborne = false;
    this.leapCooldownUntil = 0;
    this.flip = undefined;
    this.scoopCooldownUntil = 0;
    this.carrying = false;
    this.lastRockBoopAt = 0;
    this.toldCoral = false;
    this.finished = false;

    gradientBackground(this, lv.theme.waterTop, lv.theme.waterBottom);
    const sky = this.add.graphics().setScrollFactor(0).setDepth(-90);
    const [skyTop, skyBottom] = [lv.theme.skyTop ?? 0xb3e5fc, lv.theme.skyBottom ?? 0xfff8e1];
    sky.fillGradientStyle(skyTop, skyTop, skyBottom, skyBottom, 1).fillRect(0, 0, W, SURFACE_Y);
    sky.fillStyle(0xffffff, 0.9).fillEllipse(900, 60, 140, 40).fillEllipse(940, 48, 90, 44).fillEllipse(300, 90, 120, 34);
    const rays = this.add.graphics().setScrollFactor(0).setDepth(-40);
    rays.fillStyle(0xffffff, 0.06);
    for (let i = 0; i < 5; i++) rays.fillTriangle(150 + i * 260, SURFACE_Y, 250 + i * 260, SURFACE_Y, 60 + i * 260, H);
    this.add.particles(0, 0, 'bubble', {
      x: { min: 0, max: W },
      y: H,
      speedY: { min: -60, max: -120 },
      speedX: { min: -10, max: 10 },
      lifespan: { min: 3500, max: 4500 },
      frequency: 300,
      scale: { min: 0.6, max: 1.4 },
    }).setScrollFactor(0).setDepth(-20);

    this.buildWorld();

    this.dumpling = this.add.image(DUMPLING_X, this.y, 'dumpling').setDepth(10);
    this.carried = this.add.image(0, 0, 'coral').setOrigin(0.5, 1).setDepth(11).setVisible(false).setScale(0.7);
    this.trail = this.add
      .particles(0, 0, 'bubble', {
        speedX: { min: -140, max: -80 },
        speedY: { min: -40, max: 10 },
        lifespan: 900,
        scale: { start: 0.9, end: 0.3 },
        alpha: { start: 0.9, end: 0 },
        frequency: 160,
      })
      .setDepth(9);
    this.trail.startFollow(this.dumpling, -62, 4);
    this.splashes = this.add
      .particles(0, 0, 'droplet', {
        speedX: { min: -220, max: 220 },
        speedY: { min: -420, max: -160 },
        gravityY: 1100,
        lifespan: 800,
        scale: { start: 1.2, end: 0.5 },
        emitting: false,
      })
      .setDepth(13);

    this.input.on('pointerdown', () => {
      this.holding = true;
      swish();
    });
    this.input.on('pointerup', () => (this.holding = false));
    this.input.keyboard?.on('keydown-SPACE', () => (this.holding = true));
    this.input.keyboard?.on('keyup-SPACE', () => (this.holding = false));

    addHomeButton(this);
    addBlinking(this, this.dumpling);
    playMusic('dumpling');
    this.setScore = addCounter(this, 'ring', 0.5);
    this.cameras.main.setScroll(0, 0);
    this.cameras.main.fadeIn(400);
    levelBanner(this, this.levelNo, LEVEL_COUNT);
    if (this.levelNo === 1) this.time.delayedCall(1800, () => floatText(this, W / 2, H / 2, 'Hold to swim up!', 52));
  }

  // ---------- building the sea ----------

  private buildWorld(): void {
    const lv = this.lv;
    const th = lv.theme;
    const end = lv.goalX + W + 400;
    const r = rng(23 + this.levelNo);
    const V = (x: number, y: number) => new Phaser.Math.Vector2(x, y);

    for (let cx = -CHUNK; cx < end; cx += CHUNK) {
      const g = this.add.graphics().setDepth(4);
      const xs: number[] = [];
      for (let x = cx; x < cx + CHUNK; x += 16) xs.push(x);
      xs.push(cx + CHUNK);
      // Sand
      const sand = xs.map((x) => V(x, curveAt(lv.floor, x)));
      g.fillStyle(th.sand).fillPoints([...sand, V(cx + CHUNK, H + 10), V(cx, H + 10)], true);
      g.lineStyle(5, th.sandDark).strokePoints(sand);
      for (let i = 0; i < 8; i++) {
        const x = cx + r() * CHUNK;
        g.fillStyle(th.sandDark, 0.7).fillEllipse(x, curveAt(lv.floor, x) + 20 + r() * 40, 14, 5);
      }
      // Cave ceilings (rock from the top of the screen down)
      for (const cave of lv.caves) {
        const a = Math.max(cx, cave[0][0]);
        const b = Math.min(cx + CHUNK, cave[cave.length - 1][0]);
        if (a >= b) continue;
        const pts = xs.filter((x) => x >= a && x <= b);
        if (pts[0] !== a) pts.unshift(a);
        if (pts[pts.length - 1] !== b) pts.push(b);
        const edge = pts.map((x) => V(x, curveAt(cave, x)));
        g.fillStyle(th.rock).fillPoints([V(a, -10), ...edge, V(b, -10)], true);
        g.lineStyle(8, th.rockDark).strokePoints(edge);
        this.rockSpots(g, r, a, b, (x) => [0, curveAt(cave, x) - 20]);
      }
      // Rock islands
      for (const isl of lv.islands) {
        const a = Math.max(cx, isl[0][0]);
        const b = Math.min(cx + CHUNK, isl[isl.length - 1][0]);
        if (a >= b) continue;
        const pts = xs.filter((x) => x >= a && x <= b);
        if (pts[0] !== a) pts.unshift(a);
        if (pts[pts.length - 1] !== b) pts.push(b);
        const top = pts.map((x) => V(x, islandAt(isl, x)![0]));
        const bottom = pts.map((x) => V(x, islandAt(isl, x)![1]));
        g.fillStyle(th.rock).fillPoints([...top, ...bottom.reverse()], true);
        g.lineStyle(6, th.rockLight).strokePoints(top);
        g.lineStyle(6, th.rockDark).strokePoints(bottom.reverse());
        this.rockSpots(g, r, a, b, (x) => islandAt(isl, x)!);
      }
      this.chunks.push({ x: cx, g });
    }

    // Waves on the surface only where there's open water (not over caves).
    let openFrom = -CHUNK;
    const addWaves = (a: number, b: number) => {
      if (b - a > 20) this.waves.push(this.add.tileSprite(a, SURFACE_Y - 14, b - a, 28, 'waves').setOrigin(0).setDepth(12));
    };
    for (const cave of [...lv.caves].sort((p, q) => p[0][0] - q[0][0])) {
      addWaves(openFrom, cave[0][0]);
      openFrom = cave[cave.length - 1][0];
    }
    addWaves(openFrom, end);

    // Seaweed and corals on the sand.
    for (let x = 100; x < end; x += 200 + r() * 300) {
      this.add.image(x, curveAt(lv.floor, x) + 12, 'seaweed').setOrigin(0.5, 1).setDepth(3).setScale(0.7 + r() * 0.5);
    }
    const coralTints = [0xff8fc8, 0xffab91, 0xce93d8, 0xffd54f, 0x80deea];
    for (let x = 200; x < end; x += CORAL_SPACING + r() * 60) {
      const img = this.add.image(x, curveAt(lv.floor, x) + 6, 'coral').setOrigin(0.5, 1).setDepth(6).setTint(coralTints[Math.floor(r() * coralTints.length)]);
      this.corals.push({ img, x });
    }

    for (const t of lv.rings) {
      for (let i = 0; i < t.n; i++) this.addRing(t.x + i * (t.dx ?? 110), t.y + (t.amp ? Math.sin(i * 0.8) * t.amp : 0));
    }
    for (const [x, y] of lv.shrimp) {
      const s = this.add.image(x, y, 'shrimp').setDepth(7);
      this.tweens.add({ targets: s, y: y - 25, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.shrimp.push(s);
    }
    for (const s of lv.snakes) {
      const img = this.add.image(s.x, s.y, 'snake').setDepth(8);
      this.tweens.add({ targets: img, y: s.y + s.bob, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.snakes.push({ img, hissed: false });
    }
    this.chest = this.add.image(lv.goalX, curveAt(lv.floor, lv.goalX) + 8, 'chest').setOrigin(0.5, 1).setDepth(6);
  }

  private rockSpots(g: Phaser.GameObjects.Graphics, r: () => number, a: number, b: number, span: (x: number) => [number, number]): void {
    for (let i = 0; i < Math.ceil((b - a) / 90); i++) {
      const x = a + r() * (b - a);
      const [t, btm] = span(x);
      if (btm - t < 30) continue;
      g.fillStyle(this.lv.theme.rockDark, 0.5).fillEllipse(x, t + 15 + r() * (btm - t - 30), 16 + r() * 20, 10 + r() * 10);
    }
  }

  private addRing(x: number, y: number): void {
    const back = this.add.image(x, y, 'ringBack').setDepth(5);
    const front = this.add.image(x, y, 'ringFront').setDepth(11); // in front of Dumpling (10)
    this.tweens.add({ targets: [back, front], scaleX: 0.55, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.rings.push({ back, front, done: false });
  }

  // ---------- where the water is ----------

  private caveAt(x: number): number | null {
    for (const c of this.lv.caves) if (x >= c[0][0] && x <= c[c.length - 1][0]) return curveAt(c, x);
    return null;
  }

  /** Open-water gaps at x, top to bottom: [top, bottom, bottomIsSand]. */
  private gapsAt(x: number): [number, number, boolean][] {
    let gaps: [number, number, boolean][] = [[this.caveAt(x) ?? -1000, curveAt(this.lv.floor, x), true]];
    for (const isl of this.lv.islands) {
      const s = islandAt(isl, x);
      if (!s) continue;
      const [t, b] = s;
      const next: [number, number, boolean][] = [];
      for (const [a, z, sand] of gaps) {
        if (b <= a || t >= z) {
          next.push([a, z, sand]);
          continue;
        }
        if (t > a) next.push([a, t, false]);
        if (b < z) next.push([b, z, sand]);
      }
      gaps = next;
    }
    return gaps;
  }

  /** Is the point (x, y) inside rock or sand? */
  private solidAt(x: number, y: number): boolean {
    return !this.gapsAt(x).some(([a, b]) => y > a && y < b);
  }

  /**
   * Keep Dumpling in open water: find the gap she's in (or the nearest one) and keep her
   * body inside it, checking a little ahead of and behind her middle too. Returns whether
   * she's resting on sand.
   */
  private stayInWater(wx: number): boolean {
    const near = (gaps: [number, number, boolean][]) => {
      let best = gaps[0];
      let bestD = Infinity;
      for (const gp of gaps) {
        const d = this.y < gp[0] ? gp[0] - this.y : this.y > gp[1] ? this.y - gp[1] : 0;
        if (d < bestD) [best, bestD] = [gp, d];
      }
      return best;
    };
    const [a0, b0, sand] = near(this.gapsAt(wx));
    let a = a0;
    let b = b0;
    for (const sx of [wx - 40, wx + 55]) {
      // The gap at that spot that overlaps hers the most narrows where she can be.
      let bestO = -Infinity;
      let pa = a;
      let pb = b;
      for (const [ga, gb] of this.gapsAt(sx)) {
        const o = Math.min(gb, b0) - Math.max(ga, a0);
        if (o > bestO) [bestO, pa, pb] = [o, ga, gb];
      }
      a = Math.max(a, pa);
      b = Math.min(b, pb);
    }
    let lo = a + BODY_R;
    let hi = b - BODY_R;
    if (lo > hi) [lo, hi] = [a0 + BODY_R, b0 - BODY_R]; // too tight to check around her: use her middle only
    if (lo > hi) lo = hi = (a0 + b0) / 2;

    let byRock = false; // nudged by rock (not just floating at the surface or resting on sand)
    if (this.y < lo) {
      byRock = true; // only rock (a cave ceiling or an island) is ever above her like this
      this.y = lo;
      if (this.vy < 0) this.vy = 0;
    } else if (this.y > hi) {
      byRock = !sand || hi < b0 - BODY_R - 1;
      this.y = hi;
      if (this.vy > 0) this.vy = 0;
    }
    if (byRock && this.time.now - this.lastRockBoopAt > 700) {
      this.lastRockBoopAt = this.time.now;
      this.tweens.add({ targets: this.dumpling, scaleY: { from: 0.85, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    }
    return sand && this.y >= b0 - BODY_R - 1;
  }

  // ---------- main loop ----------

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    // Near the end the sea glides to a stop with the treasure chest in view.
    const stopAt = this.lv.goalX - CHEST_SCREEN_X;
    const ease = Phaser.Math.Clamp((stopAt - this.dist) / 400, 0.25, 1);
    this.dist = Math.min(stopAt, this.dist + SCROLL_SPEED * ease * dt);
    const cam = this.cameras.main;
    cam.scrollX = this.dist;
    const wx = this.dist + DUMPLING_X; // Dumpling's place in the world

    if (this.airborne) {
      this.vy += AIR_GRAVITY * dt;
      this.y += this.vy * dt;
      const ceiling = this.caveAt(wx);
      if (ceiling !== null && this.y < ceiling + BODY_R) this.splashDown(); // flew into a cave: back in the water
      else if (this.y > SURFACE_Y && this.vy > 0) this.splashDown();
    } else {
      this.vy += (this.holding ? -SWIM_ACCEL : SINK_GRAVITY) * dt;
      this.vy -= Math.sign(this.vy) * Math.min(Math.abs(this.vy), WATER_DRAG * dt);
      this.vy = Phaser.Math.Clamp(this.vy, -SWIM_MAX_SPEED, SWIM_MAX_SPEED);
      this.y += this.vy * dt;
      // At the surface (outside caves): leap out if coming up fast, otherwise float there.
      if (this.caveAt(wx) === null && this.y < SURFACE_Y) {
        if (this.vy < -LEAP_MIN_SPEED && time > this.leapCooldownUntil) this.leap();
        else {
          this.y = SURFACE_Y;
          this.vy = Math.max(0, this.vy);
        }
      }
      if (!this.airborne) {
        const onSand = this.stayInWater(wx);
        if (onSand && !this.carrying && time > this.scoopCooldownUntil) this.scoop(wx);
        this.dumpling.setAngle(Phaser.Math.Clamp(this.vy / 12, -25, 25));
      }
    }
    this.dumpling.setPosition(wx, this.y);
    if (this.carrying) {
      const a = Phaser.Math.DegToRad(this.dumpling.angle);
      const [ox, oy] = [62, -12]; // her snoot, relative to her middle
      this.carried.setPosition(wx + Math.cos(a) * ox - Math.sin(a) * oy, this.y + Math.sin(a) * ox + Math.cos(a) * oy).setAngle(this.dumpling.angle);
    }
    this.trail.frequency = this.airborne ? -1 : this.holding ? 60 : 220;

    for (const w of this.waves) w.tilePositionX += dt * 40;
    for (const c of this.chunks) c.g.setVisible(c.x + CHUNK > cam.scrollX - 64 && c.x < cam.scrollX + W + 64);

    this.touchThings(wx);
    this.moveShots(dt);
    if (!this.finished && this.dist >= stopAt - 1) this.openChest();
  }

  // ---------- leaping out of the water ----------

  private leap(): void {
    this.airborne = true;
    this.vy = -LEAP_VELOCITY;
    splash();
    this.splashes.explode(14, this.dumpling.x, SURFACE_Y);
    // A full forward flip while in the air.
    this.flip = this.tweens.add({ targets: this.dumpling, angle: { from: -25, to: 335 }, duration: 760, ease: 'Sine.easeInOut' });
    floatText(this, this.dumpling.x + 190, SURFACE_Y - 30, pick(LEAP_LINES), 40, '#ffffff');
  }

  private splashDown(): void {
    this.airborne = false;
    this.leapCooldownUntil = this.time.now + 350;
    this.flip?.stop();
    this.dumpling.setAngle(25);
    this.vy = 160;
    splash();
    this.splashes.explode(18, this.dumpling.x + 20, SURFACE_Y);
    sparkleBurst(this, this.dumpling.x, SURFACE_Y, 0xe1f5fe);
    // After landing from a flip she blows a water ring ahead.
    this.time.delayedCall(250, () => this.shoot('water'));
  }

  // ---------- coral scoop & blowing things forward ----------

  private scoop(wx: number): void {
    let best: Coral | undefined;
    for (const c of this.corals) {
      if (c.img.visible && Math.abs(c.x - (wx + 40)) < 140 && (!best || Math.abs(c.x - wx - 40) < Math.abs(best.x - wx - 40))) best = c;
    }
    if (!best) return;
    const c = best;
    this.carrying = true;
    this.scoopCooldownUntil = this.time.now + SCOOP_COOLDOWN_MS;
    c.img.setVisible(false);
    this.time.delayedCall(CORAL_REGROW_MS, () => {
      c.img.setVisible(true).setScale(0);
      this.tweens.add({ targets: c.img, scale: 1, duration: 400, ease: 'Back.easeOut' });
    });
    this.carried.setTexture('coral').setTint(c.img.tintTopLeft).setVisible(true);
    this.tweens.add({ targets: this.carried, scale: { from: 0.2, to: 0.7 }, duration: 200, ease: 'Back.easeOut' });
    pop();
    this.vy = -220; // a little "boop" off the sand
    if (!this.toldCoral) {
      this.toldCoral = true;
      floatText(this, this.dumpling.x + 80, this.y - 70, 'Coral!', 40, '#ffccbc');
    }
    this.time.delayedCall(BLOW_DELAY_MS, () => {
      this.carrying = false;
      this.carried.setVisible(false);
      this.shoot('coral', c.img.tintTopLeft);
    });
  }

  /** Blow a coral or a water ring forward from her snoot. It collects rings and shrimp it touches. */
  private shoot(kind: 'coral' | 'water', tint = 0xffffff): void {
    if (!this.scene.isActive()) return;
    const x = this.dumpling.x + 70;
    const y = this.y - (kind === 'coral' ? 6 : 0);
    const img = this.add.image(x, y, kind === 'coral' ? 'coral' : 'waterRing').setDepth(12);
    if (kind === 'coral') img.setTint(tint).setScale(0.7);
    else img.setScale(0.5);
    this.shots.push({ img, kind, age: 0 });
    blow();
    for (let i = 0; i < 4; i++) {
      const b = this.add.image(x, y + Phaser.Math.Between(-10, 10), 'bubble').setDepth(12);
      this.tweens.add({ targets: b, x: x + Phaser.Math.Between(30, 90), y: b.y + Phaser.Math.Between(-30, 30), alpha: 0, duration: 400, onComplete: () => b.destroy() });
    }
  }

  private moveShots(dt: number): void {
    const cam = this.cameras.main;
    for (const s of this.shots) {
      s.age += dt;
      s.img.x += (SCROLL_SPEED + CORAL_SPEED) * dt;
      if (s.kind === 'coral') s.img.angle += 540 * dt;
      else s.img.setScale(Math.min(1.1, 0.5 + s.age * 1.2));
      // Collects rings and shrimp it flies through.
      for (const r of this.rings) {
        if (!r.done && Math.abs(r.back.x - s.img.x) < 45 && Math.abs(r.back.y - s.img.y) < 55) this.ringThrough(r);
      }
      for (const sh of this.shrimp) {
        if (sh.active && Math.abs(sh.x - s.img.x) < 50 && Math.abs(sh.y - s.img.y) < 50) this.eatShrimp(sh);
      }
      const gone = s.img.x > cam.scrollX + W + 120 || this.solidAt(s.img.x, s.img.y);
      if (gone) {
        if (s.img.x < cam.scrollX + W) sparkleBurst(this, s.img.x, s.img.y, s.kind === 'coral' ? s.img.tintTopLeft : 0xe1f5fe);
        s.img.destroy();
      }
    }
    this.shots = this.shots.filter((s) => s.img.active);
  }

  // ---------- rings, snacks, baddies, treasure ----------

  private touchThings(wx: number): void {
    const cam = this.cameras.main;
    for (const r of this.rings) {
      r.front.setScale(r.back.scaleX, r.back.scaleY);
      if (!r.done && r.back.x < wx) {
        r.done = true;
        if (Math.abs(r.back.y - this.y) < 55) this.ringThrough(r);
      }
    }
    for (const s of this.shrimp) {
      if (s.active && Math.abs(s.x - wx) < 70 && Math.abs(s.y - this.y) < 50) this.eatShrimp(s);
    }
    for (const sn of this.snakes) {
      if (!sn.hissed && sn.img.x < cam.scrollX + W + 60) {
        sn.hissed = true;
        hiss();
      }
      if (Math.abs(sn.img.x - wx) < 75 && Math.abs(sn.img.y - this.y) < 42) this.bump(sn);
    }
  }

  private ringThrough(r: Ring): void {
    r.done = true;
    ding();
    sparkleBurst(this, r.back.x, r.back.y, 0xffeb3b);
    this.tweens.killTweensOf([r.back, r.front]);
    this.tweens.add({ targets: [r.back, r.front], scale: 1.6, alpha: 0, duration: 300 });
    this.score++;
    this.setScore(this.score);
    if (this.score % 10 === 0) {
      yay();
      floatText(this, this.dumpling.x + 120, this.y - 60, 'Splash-tastic!', 44, '#ffeb3b');
    }
  }

  private eatShrimp(s: Img): void {
    pop();
    sparkleBurst(this, s.x, s.y, 0xff8a65);
    floatText(this, s.x, s.y - 30, 'Yum, shrimp!', 34, '#ffccbc');
    s.destroy();
  }

  private bump(sn: Snake): void {
    const now = this.time.now;
    if (now < this.hurtUntil) return;
    this.hurtUntil = now + 1500;
    bonk();
    hiss();
    this.vy = this.y < sn.img.y ? -300 : 300;
    this.tweens.add({ targets: this.dumpling, alpha: 0.3, duration: 120, yoyo: true, repeat: 5, onComplete: () => this.dumpling.setAlpha(1) });
  }

  /** Reached the treasure chest: it pops open, then tracing a word before the next dive. */
  private openChest(): void {
    this.finished = true;
    this.chest.setTexture('chestOpen');
    this.tweens.add({ targets: this.chest, scale: { from: 1.3, to: 1 }, duration: 500, ease: 'Back.easeOut' });
    yay();
    this.time.delayedCall(450, () => yay());
    const colors = [0xffd54f, 0xffffff, 0xff8fc8, 0x80deea];
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 150, () => sparkleBurst(this, this.chest.x + Phaser.Math.Between(-80, 80), this.chest.y - Phaser.Math.Between(60, 200), colors[i % colors.length]));
    }
    floatText(this, this.dumpling.x + 200, this.y - 80, 'Treasure!', 56, '#ffd54f');
    if (this.levelNo === LEVEL_COUNT) {
      // She finished every level: a bigger party.
      const t = this.add.text(W / 2, H / 2 - 120, `All ${LEVEL_COUNT} levels!`, textStyle(76, '#fff176')).setOrigin(0.5).setScrollFactor(0).setDepth(1500).setScale(0);
      this.tweens.add({ targets: t, scale: 1, duration: 500, ease: 'Back.easeOut' });
      const cam = this.cameras.main;
      for (let i = 0; i < 16; i++) {
        this.time.delayedCall(i * 120, () => sparkleBurst(this, cam.scrollX + Phaser.Math.Between(100, W - 100), Phaser.Math.Between(80, H - 200), [0xffd54f, 0xffffff, 0xff8fc8, 0x80deea][i % 4]));
      }
    }
    // Then: trace a word, and on to the next level.
    this.time.delayedCall(NEXT_LEVEL_MS, () => {
      saveLevel('dumpling', this.levelNo + 1);
      const th = this.lv.theme;
      this.scene.launch('Trace', { word: wordForLevel(this.levelNo), hero: 'dumpling', returnTo: 'Dumpling', top: th.waterTop, bottom: th.waterBottom });
      this.scene.pause();
    });
  }
}

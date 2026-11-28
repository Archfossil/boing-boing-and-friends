import Phaser from 'phaser';
import { pop, yay, note, swish, bonk } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { FLOYD_LINES, pick } from '../game/characters';
import { W, H, FONT, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, SpeechBubble, gradientBackground, textStyle } from '../game/ui';

// Floyd's Cave Paintings: paint first, then spell what you painted. No voices.
//  1. PICK one of three pictures to paint; Floyd flies to it on the cave wall.
//  2. PAINT: 🖌 free painting with any colour, or 123 paint-by-numbers (tap a numbered
//     area with the matching numbered pot). ◀ ▶ fly between paintings; the cards button
//     starts a new round, whose paintings are added further along the cave.
//  3. SPELL IT: when she's done (the ✓ button, or finishing paint-by-numbers) a card shows
//     the picture with its word underneath (TREE), empty letter boxes, and a little keyboard
//     of scrambled letters. She types the word by tapping the keys in order: the next letter
//     glows; a wrong key just wobbles; if she's stuck, the right key pulses. Then the word
//     appears under her painting.

// ---------- tunables ----------
const ROUND_SIZE = 3; // flash cards per round
const KEY_COUNT = 9; // keys on the little keyboard: the word's letters plus some others
const KEY_HINT_MS = 5000; // no right key for this long → the right key gently pulses
const EXTRA_LETTERS = 'ABCDEFGHIKLMNOPRSTUW'; // where the "other" keys come from
const NUMBER_ASSIST = 22; // taps this close (picture units) to the right area still count
const PAINT_SCALE = 1.4; // pictures are drawn in a 400×300 box, painted at 560×420
const PAINT_GAP = 1100; // distance between paintings on the cave wall
const PY = 300; // middle of the paintings
const FREE_COLORS = [0xe53935, 0xff9800, 0xfdd835, 0x66bb6a, 0x42a5f5, 0xab47bc, 0xf48fb1, 0x8d6e63, 0x3e2723];
const INK = 0x3e2723; // charcoal outlines

// ---------- pictures ----------
// Each picture lives in a 400×300 box. Regions are filled in order (later ones on top);
// `n` is the paint-by-numbers number (1 = first colour). `deco` lines are outline only.
type Shape = { poly: number[] } | { circle: [number, number, number] } | { ellipse: [number, number, number, number] } | { rect: [number, number, number, number] };
type Deco = { line: number[] } | { arc: [number, number, number, number, number] }; // arc: x, y, r, start, end (radians)
interface Region { s: Shape; n: number }
interface Picture { word: string; colors: number[]; regions: Region[]; deco?: Deco[] }

const PI = Math.PI;
function starPoly(cx: number, cy: number, ro: number, ri: number): number[] {
  const pts: number[] = [];
  for (let i = 0; i < 10; i++) {
    const a = -PI / 2 + (i * PI) / 5;
    const r = i % 2 ? ri : ro;
    pts.push(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  }
  return pts;
}
function sunRays(): Region[] {
  return Array.from({ length: 8 }, (_, k) => {
    const a = (k * PI) / 4;
    const p = (ang: number, r: number) => [200 + Math.cos(ang) * r, 150 + Math.sin(ang) * r];
    return { s: { poly: [...p(a - 0.28, 92), ...p(a, 145), ...p(a + 0.28, 92)] }, n: 2 };
  });
}

const PICTURES: Picture[] = [
  {
    word: 'CAR',
    colors: [0xe53935, 0x81d4fa, 0x616161, 0xfdd835],
    regions: [
      { s: { poly: [30, 200, 30, 160, 95, 150, 135, 95, 265, 95, 310, 150, 370, 160, 370, 200] }, n: 1 },
      { s: { poly: [148, 108, 195, 108, 195, 150, 117, 150] }, n: 2 },
      { s: { poly: [207, 108, 255, 108, 290, 150, 207, 150] }, n: 2 },
      { s: { circle: [110, 205, 42] }, n: 3 },
      { s: { circle: [290, 205, 42] }, n: 3 },
      { s: { circle: [110, 205, 19] }, n: 4 },
      { s: { circle: [290, 205, 19] }, n: 4 },
    ],
    deco: [{ line: [10, 250, 390, 250] }],
  },
  {
    word: 'SUN',
    colors: [0xfdd835, 0xff9800, 0xf48fb1],
    regions: [...sunRays(), { s: { circle: [200, 150, 88] }, n: 1 }, { s: { circle: [160, 172, 18] }, n: 3 }, { s: { circle: [240, 172, 18] }, n: 3 }],
    deco: [{ arc: [175, 140, 12, PI, 2 * PI] }, { arc: [225, 140, 12, PI, 2 * PI] }, { arc: [200, 165, 34, 0.2 * PI, 0.8 * PI] }],
  },
  {
    word: 'FISH',
    colors: [0xff9800, 0xfdd835, 0x4fc3f7, 0xffffff],
    regions: [
      { s: { poly: [85, 150, 20, 85, 20, 215] }, n: 2 },
      { s: { poly: [150, 92, 205, 38, 245, 92] }, n: 2 },
      { s: { ellipse: [190, 150, 230, 140] }, n: 1 },
      { s: { circle: [252, 132, 20] }, n: 4 },
      { s: { circle: [340, 78, 20] }, n: 3 },
      { s: { circle: [365, 30, 16] }, n: 3 },
    ],
    deco: [{ arc: [268, 168, 20, 0.15 * PI, 0.65 * PI] }, { line: [160, 100, 175, 150, 160, 200] }],
  },
  {
    word: 'CAT',
    colors: [0xffb74d, 0xf8bbd0, 0x81c784],
    regions: [
      { s: { poly: [90, 130, 100, 2, 195, 75] }, n: 1 },
      { s: { poly: [310, 130, 300, 2, 205, 75] }, n: 1 },
      { s: { poly: [118, 92, 120, 48, 152, 78] }, n: 2 },
      { s: { poly: [282, 92, 280, 48, 248, 78] }, n: 2 },
      { s: { circle: [200, 172, 100] }, n: 1 },
      { s: { circle: [158, 150, 22] }, n: 3 },
      { s: { circle: [242, 150, 22] }, n: 3 },
      { s: { poly: [180, 182, 220, 182, 200, 206] }, n: 2 },
    ],
    deco: [
      { arc: [186, 210, 14, 0.1 * PI, 0.9 * PI] }, { arc: [214, 210, 14, 0.1 * PI, 0.9 * PI] },
      { line: [128, 196, 60, 186] }, { line: [128, 210, 62, 222] }, { line: [272, 196, 340, 186] }, { line: [272, 210, 338, 222] },
    ],
  },
  {
    word: 'TREE',
    colors: [0x66bb6a, 0x8d6e63, 0xe53935],
    regions: [
      { s: { rect: [170, 165, 60, 125] }, n: 2 },
      { s: { circle: [130, 145, 58] }, n: 1 },
      { s: { circle: [270, 145, 58] }, n: 1 },
      { s: { circle: [200, 100, 78] }, n: 1 },
      { s: { circle: [165, 95, 18] }, n: 3 },
      { s: { circle: [238, 118, 18] }, n: 3 },
      { s: { circle: [125, 160, 18] }, n: 3 },
      { s: { circle: [275, 165, 18] }, n: 3 },
    ],
    deco: [{ line: [40, 290, 360, 290] }],
  },
  {
    word: 'BOAT',
    colors: [0x8d6e63, 0xffffff, 0x42a5f5, 0xe53935],
    regions: [
      { s: { rect: [0, 238, 400, 62] }, n: 3 },
      { s: { poly: [55, 195, 345, 195, 300, 252, 100, 252] }, n: 1 },
      { s: { rect: [194, 45, 14, 150] }, n: 1 },
      { s: { poly: [218, 60, 218, 185, 322, 185] }, n: 2 },
      { s: { poly: [184, 82, 184, 185, 108, 185] }, n: 2 },
      { s: { poly: [208, 12, 208, 46, 255, 29] }, n: 4 },
    ],
  },
  {
    word: 'STAR',
    colors: [0xfdd835, 0xf48fb1, 0x81d4fa],
    regions: [
      { s: { poly: starPoly(200, 160, 128, 56) }, n: 1 },
      { s: { circle: [168, 178, 17] }, n: 2 },
      { s: { circle: [232, 178, 17] }, n: 2 },
      { s: { poly: starPoly(55, 55, 40, 17) }, n: 3 },
      { s: { poly: starPoly(345, 245, 40, 17) }, n: 3 },
    ],
    deco: [{ arc: [180, 150, 10, PI, 2 * PI] }, { arc: [220, 150, 10, PI, 2 * PI] }, { arc: [200, 175, 22, 0.2 * PI, 0.8 * PI] }],
  },
  {
    word: 'HOUSE',
    colors: [0xe53935, 0xfdd835, 0x8d6e63, 0x81d4fa],
    regions: [
      { s: { rect: [268, 40, 38, 75] }, n: 1 },
      { s: { rect: [80, 140, 240, 150] }, n: 2 },
      { s: { poly: [55, 148, 200, 38, 345, 148] }, n: 1 },
      { s: { rect: [172, 200, 56, 90] }, n: 3 },
      { s: { rect: [100, 168, 54, 50] }, n: 4 },
      { s: { rect: [246, 168, 54, 50] }, n: 4 },
    ],
    deco: [{ line: [127, 168, 127, 218] }, { line: [100, 193, 154, 193] }, { line: [273, 168, 273, 218] }, { line: [246, 193, 300, 193] }],
  },
];

// ---------- drawing pictures ----------

function pts(nums: number[], ox: number, oy: number, k: number): Phaser.Math.Vector2[] {
  const out: Phaser.Math.Vector2[] = [];
  for (let i = 0; i < nums.length; i += 2) out.push(new Phaser.Math.Vector2(ox + nums[i] * k, oy + nums[i + 1] * k));
  return out;
}

function drawShape(g: Phaser.GameObjects.Graphics, s: Shape, ox: number, oy: number, k: number, fill: boolean): void {
  if ('poly' in s) {
    if (fill) g.fillPoints(pts(s.poly, ox, oy, k), true);
    else g.strokePoints(pts(s.poly, ox, oy, k), true, true);
  } else if ('circle' in s) {
    const [x, y, r] = s.circle;
    if (fill) g.fillCircle(ox + x * k, oy + y * k, r * k);
    else g.strokeCircle(ox + x * k, oy + y * k, r * k);
  } else if ('ellipse' in s) {
    const [x, y, w, h] = s.ellipse;
    if (fill) g.fillEllipse(ox + x * k, oy + y * k, w * k, h * k);
    else g.strokeEllipse(ox + x * k, oy + y * k, w * k, h * k);
  } else {
    const [x, y, w, h] = s.rect;
    if (fill) g.fillRect(ox + x * k, oy + y * k, w * k, h * k);
    else g.strokeRect(ox + x * k, oy + y * k, w * k, h * k);
  }
}

/** Draw a picture's outlines (and, for the flash cards, its colours too). */
function drawPicture(g: Phaser.GameObjects.Graphics, pic: Picture, ox: number, oy: number, k: number, colored: boolean): void {
  if (colored) for (const r of pic.regions) drawShape(g.fillStyle(pic.colors[r.n - 1]), r.s, ox, oy, k, true);
  g.lineStyle(Math.max(3, 5.5 * k), INK);
  for (const r of pic.regions) drawShape(g, r.s, ox, oy, k, false);
  for (const d of pic.deco ?? []) {
    if ('line' in d) g.strokePoints(pts(d.line, ox, oy, k));
    else {
      const [x, y, r, a, b] = d.arc;
      g.beginPath().arc(ox + x * k, oy + y * k, r * k, a, b).strokePath();
    }
  }
}

function contains(s: Shape, x: number, y: number): boolean {
  if ('poly' in s) return Phaser.Geom.Polygon.Contains(new Phaser.Geom.Polygon(s.poly), x, y);
  if ('circle' in s) return (x - s.circle[0]) ** 2 + (y - s.circle[1]) ** 2 <= s.circle[2] ** 2;
  if ('ellipse' in s) {
    const [cx, cy, w, h] = s.ellipse;
    return ((x - cx) / (w / 2)) ** 2 + ((y - cy) / (h / 2)) ** 2 <= 1;
  }
  const [rx, ry, rw, rh] = s.rect;
  return x >= rx && x <= rx + rw && y >= ry && y <= ry + rh;
}

function centre(s: Shape): [number, number] {
  if ('poly' in s) {
    let x = 0;
    let y = 0;
    const n = s.poly.length / 2;
    for (let i = 0; i < s.poly.length; i += 2) [x, y] = [x + s.poly[i], y + s.poly[i + 1]];
    return [x / n, y / n];
  }
  if ('circle' in s) return [s.circle[0], s.circle[1]];
  if ('ellipse' in s) return [s.ellipse[0], s.ellipse[1]];
  return [s.rect[0] + s.rect[2] / 2, s.rect[1] + s.rect[3] / 2];
}

/**
 * Where to put an area's number: its middle if that's visible, otherwise the nearest spot
 * that's inside the area, not covered by anything drawn on top of it, and has a little room
 * around it (so tapping the number really taps that area).
 */
function labelSpot(pic: Picture, i: number): [number, number] {
  const s = pic.regions[i].s;
  const above = pic.regions.slice(i + 1).map((r) => r.s);
  const free = (x: number, y: number) => contains(s, x, y) && !above.some((o) => contains(o, x, y));
  const roomy = (x: number, y: number) => [[0, 0], [18, 0], [-18, 0], [0, 16], [0, -16]].every(([dx, dy]) => free(x + dx, y + dy));
  const [cx, cy] = centre(s);
  if (roomy(cx, cy)) return [cx, cy];
  const nearest = (ok: (x: number, y: number) => boolean): [number, number] | null => {
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let y = 0; y <= 300; y += 4) {
      for (let x = 0; x <= 400; x += 4) {
        const d = (x - cx) ** 2 + (y - cy) ** 2;
        if (d < bestD && ok(x, y)) [best, bestD] = [[x, y], d];
      }
    }
    return best;
  };
  return nearest(roomy) ?? nearest(free) ?? [cx, cy]; // squeezed areas: any visible spot will do
}

/**
 * Pin a container and everything inside it (however deeply nested) to the screen.
 * Phaser checks each child's own scroll factor when testing taps, so pinning only the outer
 * container makes buttons inside it untappable once the camera has scrolled.
 */
function pinAll(o: Phaser.GameObjects.GameObject): void {
  (o as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor?.(0);
  if (o instanceof Phaser.GameObjects.Container) for (const child of o.list) pinAll(child);
}

const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;
const wait = (scene: Phaser.Scene, ms: number) => new Promise<void>((res) => scene.time.delayedCall(ms, res));

// ---------- runtime types ----------

type C = Phaser.GameObjects.Container;
interface PicCard { pic: Picture; c: C }
interface Typing {
  word: string;
  typed: number; // letters typed so far
  model: Phaser.GameObjects.Text[]; // the word under the picture
  slots: Phaser.GameObjects.Text[]; // the boxes she types into
  keys: { ch: string; c: C }[];
  marker: Phaser.GameObjects.Graphics; // underline under the next letter to find
  lastGoodAt: number;
  lastHintAt: number;
}
interface Painting {
  pic: Picture;
  cx: number;
  fills: Phaser.GameObjects.Graphics;
  rt: Phaser.GameObjects.RenderTexture;
  labels: Phaser.GameObjects.Text[];
  filled: boolean[];
  caption: Phaser.GameObjects.Text[];
  done: boolean; // all paint-by-numbers areas filled
  spelled: boolean; // she's typed its word
}

export class ArtScene extends Phaser.Scene {
  private phase: 'type' | 'pick' | 'fly' | 'paint' = 'type';
  private floyd!: Phaser.GameObjects.Image;
  private floydAt = { x: 0, y: 0 };
  private flying = false;
  private bubble!: SpeechBubble;
  private setScore!: (n: number) => void;
  private score = 0;
  private used = new Set<string>();
  // typing phase
  private overlay?: C;
  private round: Picture[] = [];
  private spelling?: Painting; // the painting whose word she's typing
  private card?: C;
  private typing?: Typing;
  private pics: PicCard[] = [];
  private lightToken = 0;
  // paint phase
  private paintings: Painting[] = [];
  private cur = 0;
  private mode: 'free' | 'numbers' = 'free';
  private freeColor = 0;
  private numColor = 1;
  private palette?: C;
  private paintUI: Phaser.GameObjects.GameObject[] = [];
  private arrowL!: Phaser.GameObjects.Image;
  private arrowR!: Phaser.GameObjects.Image;
  private brushBtn!: C;
  private doneBtn!: C;
  private numBtn!: C;
  private stroke?: { x: number; y: number };

  constructor() {
    super('Art');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.phase = 'type';
    this.flying = false;
    this.score = 0;
    this.used = new Set();
    this.overlay = undefined;
    this.round = [];
    this.spelling = undefined;
    this.card = undefined;
    this.typing = undefined;
    this.pics = [];
    this.lightToken = 0;
    this.paintings = [];
    this.cur = 0;
    this.mode = 'free';
    this.freeColor = 0;
    this.numColor = 1;
    this.palette = undefined;
    this.paintUI = [];
    this.stroke = undefined;

    gradientBackground(this, 0x5d4037, 0x8d6e63);
    // Stalactites along the cave roof and a warm glow, drifting slowly as Floyd flies.
    const roof = this.add.graphics().setScrollFactor(0.3).setDepth(-50);
    const r = new Phaser.Math.RandomDataGenerator(['cave']);
    for (let x = -100; x < 6000; x += r.between(50, 110)) roof.fillStyle(0x3e2723).fillTriangle(x, -5, x + r.between(40, 80), -5, x + 25, r.between(30, 90));
    roof.fillStyle(0xffb74d, 0.08).fillCircle(640, 400, 500);

    this.floydAt = { x: 230, y: 95 };
    this.floyd = this.add.image(this.floydAt.x, this.floydAt.y, 'floyd').setDepth(900);
    addBlinking(this, this.floyd);
    this.bubble = new SpeechBubble(this);
    this.bubble.setDepth(950);

    addHomeButton(this);
    this.setScore = addCounter(this, 'songStar', 0.42);
    this.buildPaintUI();
    this.setPaintUIVisible(false);

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => this.onDown(p));
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onMove(p));
    this.input.on('pointerup', () => this.onUp());

    playMusic('art');
    this.startRound();
  }

  update(time: number): void {
    this.hintIfStuck(time);
    // Floyd bobs and flaps (faster while flying).
    const flap = Math.abs(Math.sin(time / (this.flying ? 70 : 260)));
    this.floyd.setPosition(this.floydAt.x, this.floydAt.y + Math.sin(time / 420) * 6).setScale(1, 1 - flap * (this.flying ? 0.22 : 0.06));
    const cam = this.cameras.main;
    this.bubble.setPosition(
      Phaser.Math.Clamp(this.floydAt.x + (this.floyd.flipX ? -190 : 190), cam.scrollX + 180, cam.scrollX + W - 180),
      this.floydAt.y + 20,
    );
  }

  private floydSays(lines: string[]): void {
    this.bubble.say(pick(lines), 2200);
  }

  // ======================= 1. PICK A PICTURE =======================

  private startRound(): void {
    this.phase = 'pick';
    this.setPaintUIVisible(false);
    const cam = this.cameras.main;
    this.floyd.setFlipX(false);
    this.floydAt = { x: cam.scrollX + 470, y: 66 };

    // Three pictures, preferring ones she hasn't seen yet this time.
    let pool = PICTURES.filter((p) => !this.used.has(p.word));
    if (pool.length < ROUND_SIZE) {
      this.used.clear();
      pool = [...PICTURES];
    }
    this.round = Phaser.Utils.Array.Shuffle([...pool]).slice(0, ROUND_SIZE);
    this.round.forEach((p) => this.used.add(p.word));

    const o = (this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(800));
    o.add(this.add.rectangle(W / 2, H / 2, W, H, 0x4e342e, 0.96));
    pinAll(o);
    this.floydSays(FLOYD_LINES.pick);
    const xs = [300, 640, 980];
    this.pics = this.round.map((pic, i) => {
      const c = this.add.container(xs[i], 360);
      const bg = this.add.graphics();
      bg.fillStyle(0xefebe9).fillRoundedRect(-145, -115, 290, 230, 26);
      bg.lineStyle(6, 0xa1887f).strokeRoundedRect(-145, -115, 290, 230, 26);
      const g = this.add.graphics();
      drawPicture(g, pic, -124, -95, 0.62, true);
      c.add([bg, g]);
      o.add(c);
      pinAll(c);
      c.setScale(0);
      this.tweens.add({ targets: c, scale: 1, duration: 350, delay: i * 120, ease: 'Back.easeOut' });
      this.tweens.add({ targets: c, scale: 1.06, duration: 500, delay: 500 + i * 120, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      return { pic, c };
    });
  }

  // ======================= 3. SPELL WHAT YOU PAINTED =======================

  /** She's done painting: a card to type the painting's word on. */
  private spellPainting(p: Painting): void {
    if (p.spelled || this.phase === 'type') return;
    this.phase = 'type';
    this.spelling = p;
    this.stroke = undefined;
    this.setPaintUIVisible(false);
    const cam = this.cameras.main;
    this.floyd.setFlipX(false);
    this.floydAt = { x: cam.scrollX + 470, y: 66 };
    const o = (this.overlay = this.add.container(0, 0).setScrollFactor(0).setDepth(800));
    o.add(this.add.rectangle(W / 2, H / 2, W, H, 0x4e342e, 0.96));
    pinAll(o);
    this.showCard(p.pic);
  }

  /** One flash card: picture, its word, empty boxes, and a keyboard to type it on. */
  private showCard(pic: Picture): void {
    this.card?.destroy();
    const word = pic.word;
    const n = word.length;
    const c = (this.card = this.add.container(0, 0));
    this.overlay!.add(c);

    // The picture, big, with the word underneath.
    const bg = this.add.graphics();
    bg.fillStyle(0xefebe9).fillRoundedRect(110, 120, 440, 340, 30);
    bg.lineStyle(6, 0xa1887f).strokeRoundedRect(110, 120, 440, 340, 30);
    const art = this.add.graphics();
    drawPicture(art, pic, 130, 140, 1, true);
    const gap = n >= 5 ? 66 : 76;
    const model = [...word].map((ch, j) =>
      this.add.text(330 + (j - (n - 1) / 2) * gap, 540, ch, { fontFamily: FONT, fontSize: '80px', color: '#fff3e0' }).setOrigin(0.5),
    );
    const marker = this.add.graphics();

    // Empty boxes to type into.
    const boxes = this.add.graphics();
    const slots = [...word].map((_, j) => {
      const x = 900 + (j - (n - 1) / 2) * 104;
      boxes.fillStyle(0xffffff, 0.12).fillRoundedRect(x - 44, 125, 88, 104, 16);
      boxes.lineStyle(4, 0xffe0b2, 0.8).strokeRoundedRect(x - 44, 125, 88, 104, 16);
      return this.add.text(x, 178, '', { fontFamily: FONT, fontSize: '72px', color: '#ffffff' }).setOrigin(0.5);
    });

    // The keyboard: the word's letters plus a few others, scrambled, in two staggered rows.
    const letters = [...new Set(word)];
    const extras = Phaser.Utils.Array.Shuffle([...EXTRA_LETTERS].filter((ch) => !word.includes(ch)));
    while (letters.length < KEY_COUNT) letters.push(extras.pop()!);
    Phaser.Utils.Array.Shuffle(letters);
    const keys = letters.map((ch, i) => {
      const row = i < 5 ? 0 : 1;
      const x = 900 + (row === 0 ? i - 2 : i - 5 - 1.5) * 114;
      const y = row === 0 ? 345 : 465;
      const kbg = this.add.graphics();
      kbg.fillStyle(0x3e2723, 0.35).fillRoundedRect(-50, -44, 100, 100, 18);
      kbg.fillStyle(0xffffff).fillRoundedRect(-50, -50, 100, 100, 18);
      kbg.lineStyle(4, 0xbcaaa4).strokeRoundedRect(-50, -50, 100, 100, 18);
      const label = this.add.text(0, 0, ch, { fontFamily: FONT, fontSize: '62px', color: hex(INK) }).setOrigin(0.5);
      const key = this.add.container(x, y, [kbg, label]).setSize(100, 100);
      key.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.typeKey(ch, key);
      });
      key.setScale(0);
      this.tweens.add({ targets: key, scale: 1, duration: 260, delay: 250 + i * 40, ease: 'Back.easeOut' });
      return { ch, c: key };
    });

    c.add([bg, art, marker, boxes, ...model, ...slots, ...keys.map((k) => k.c)]);
    pinAll(c);
    c.setAlpha(0);
    this.tweens.add({ targets: c, alpha: 1, duration: 250 });
    this.typing = { word, typed: 0, model, slots, keys, marker, lastGoodAt: this.time.now, lastHintAt: 0 };
    this.markNext();
    this.floydSays(FLOYD_LINES.type);
  }

  /** Colour the word: typed letters green, the next one to find glowing orange and underlined. */
  private markNext(): void {
    const t = this.typing!;
    t.marker.clear();
    t.model.forEach((l, j) => {
      l.setColor(j < t.typed ? '#81c784' : j === t.typed ? '#ffb74d' : '#fff3e0');
      if (j === t.typed) {
        t.marker.fillStyle(0xffb74d).fillRoundedRect(l.x - 26, l.y + 44, 52, 9, 4);
        this.tweens.add({ targets: l, scale: { from: 1.25, to: 1 }, duration: 300, ease: 'Back.easeOut' });
      }
    });
  }

  private typeKey(ch: string, key: C): void {
    const t = this.typing;
    if (this.phase !== 'type' || !t || t.typed >= t.word.length) return;
    this.tweens.add({ targets: key, scale: { from: 0.88, to: 1 }, duration: 180, ease: 'Back.easeOut' });
    if (ch !== t.word[t.typed]) {
      // Not that one: a little wobble, and the letter she needs glows again.
      bonk();
      this.tweens.add({ targets: key, angle: { from: -10, to: 10 }, duration: 60, yoyo: true, repeat: 2, onComplete: () => key.setAngle(0) });
      this.tweens.add({ targets: t.model[t.typed], scale: { from: 1.4, to: 1 }, duration: 400, ease: 'Back.easeOut' });
      return;
    }
    const slot = t.slots[t.typed];
    slot.setText(ch);
    this.tweens.add({ targets: slot, scale: { from: 1.6, to: 1 }, duration: 250, ease: 'Back.easeOut' });
    sparkleBurst(this, slot.x, slot.y, 0xffeb3b);
    note(64 + t.typed * 2, 0.35);
    t.typed++;
    t.lastGoodAt = this.time.now;
    this.markNext();
    if (t.typed === t.word.length) this.wordTyped();
  }

  /** Stuck for a while: the key she needs gently pulses. */
  private hintIfStuck(time: number): void {
    const t = this.typing;
    if (this.phase !== 'type' || !t || t.typed >= t.word.length) return;
    if (time - t.lastGoodAt < KEY_HINT_MS || time - t.lastHintAt < 3000) return;
    t.lastHintAt = time;
    const key = t.keys.find((k) => k.ch === t.word[t.typed]);
    if (key) this.tweens.add({ targets: key.c, scale: { from: 1, to: 1.15 }, duration: 300, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
  }

  private wordTyped(): void {
    const t = this.typing!;
    yay();
    this.floydSays(FLOYD_LINES.typed);
    t.slots.forEach((l, j) => {
      l.setColor('#81c784');
      this.tweens.add({ targets: l, y: l.y - 18, duration: 160, delay: j * 70, yoyo: true, ease: 'Quad.easeOut' });
    });
    this.time.delayedCall(1500, () => {
      if (this.phase !== 'type') return;
      const p = this.spelling!;
      p.spelled = true;
      this.spelling = undefined;
      this.card?.destroy();
      this.card = undefined;
      this.typing = undefined;
      const o = this.overlay!;
      this.overlay = undefined;
      this.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: () => o.destroy() });
      // Back to the painting: Floyd perches again and her word appears under it.
      this.floyd.setFlipX(true);
      this.floydAt = { x: p.cx + 250, y: 70 };
      this.phase = 'paint';
      this.setPaintUIVisible(true);
      for (const l of p.caption) l.setAlpha(1);
      void this.lightUp(p.caption);
      for (let i = 0; i < 6; i++) this.time.delayedCall(i * 120, () => sparkleBurst(this, p.cx + Phaser.Math.Between(-200, 200), PY + Phaser.Math.Between(150, 280), 0xffeb3b));
    });
  }

  private picAt(x: number, y: number): PicCard | undefined {
    return this.pics.find((p) => Math.abs(x - p.c.x) < 150 && Math.abs(y - p.c.y) < 190);
  }

  /** Light up each letter in turn with a little rising note, then bounce the whole word. */
  private async lightUp(letters: Phaser.GameObjects.Text[]): Promise<void> {
    const token = ++this.lightToken;
    const colors = letters.map((l) => l.style.color as string);
    for (let i = 0; i < letters.length; i++) {
      if (token !== this.lightToken || !letters[i].active) break;
      letters[i].setColor('#ffb74d');
      this.tweens.add({ targets: letters[i], scale: { from: 1.45, to: 1 }, duration: 350, ease: 'Back.easeOut' });
      note(72 + i * 2, 0.35);
      await wait(this, 320);
    }
    letters.forEach((l, i) => l.active && l.setColor(colors[i]));
    for (const l of letters) if (l.active) this.tweens.add({ targets: l, y: l.y - 14, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
  }

  private choosePicture(pc: PicCard): void {
    this.phase = 'fly';
    pop();
    sparkleBurst(this, pc.c.x, pc.c.y, 0xffeb3b);
    const first = this.paintings.length;
    for (const p of this.pics) this.addPainting(p.pic);
    const target = first + this.pics.indexOf(pc);
    this.pics = [];
    const o = this.overlay!;
    this.overlay = undefined;
    this.tweens.add({ targets: o, alpha: 0, duration: 400, onComplete: () => o.destroy() });
    this.time.delayedCall(250, () => this.flyTo(target));
  }

  // ======================= 2. THE CAVE WALL =======================

  private addPainting(pic: Picture): void {
    const idx = this.paintings.length;
    const cx = W / 2 + idx * PAINT_GAP;
    const ox = cx - 280;
    const oy = PY - 210;
    // A smooth rock slab to paint on.
    const slab = this.add.graphics().setDepth(1);
    slab.fillStyle(0x000000, 0.25).fillRoundedRect(cx - 302, PY - 232, 620, 480, 40);
    slab.fillStyle(0xd7ccc8).fillRoundedRect(cx - 310, PY - 240, 620, 480, 40);
    slab.lineStyle(8, 0xa1887f).strokeRoundedRect(cx - 310, PY - 240, 620, 480, 40);
    const r = new Phaser.Math.RandomDataGenerator([pic.word, String(idx)]);
    for (let i = 0; i < 40; i++) slab.fillStyle(0xbcaaa4, 0.6).fillCircle(cx + r.between(-290, 290), PY + r.between(-220, 220), r.between(2, 6));
    const fills = this.add.graphics().setDepth(2);
    const rt = this.add.renderTexture(ox, oy, 560, 420).setOrigin(0).setDepth(3);
    const outline = this.add.graphics().setDepth(4);
    drawPicture(outline, pic, ox, oy, PAINT_SCALE, false);
    const labels = pic.regions.map((reg, i) => {
      const [lx, ly] = labelSpot(pic, i);
      return this.add.text(ox + lx * PAINT_SCALE, oy + ly * PAINT_SCALE, String(reg.n), textStyle(30, hex(INK), '#ffffff')).setOrigin(0.5).setDepth(5).setVisible(false);
    });
    // The word, written under the painting once she's spelled it.
    const n = pic.word.length;
    const caption = [...pic.word].map((ch, j) =>
      this.add.text(cx + (j - (n - 1) / 2) * 46, PY + 268, ch, textStyle(50, '#fff3e0', '#4e342e')).setOrigin(0.5).setDepth(5).setAlpha(0),
    );
    this.paintings.push({ pic, cx, fills, rt, labels, filled: pic.regions.map(() => false), caption, done: false, spelled: false });
  }

  private flyTo(i: number): void {
    const p = this.paintings[i];
    if (!p) return;
    this.phase = 'fly';
    this.flying = true;
    this.stroke = undefined;
    this.setPaintUIVisible(false);
    const cam = this.cameras.main;
    const from = { ...this.floydAt };
    const to = { x: p.cx + 250, y: 70 };
    this.floyd.setFlipX(to.x < from.x);
    const dur = Phaser.Math.Clamp(Math.abs(to.x - from.x) * 0.9, 700, 1600);
    if (Math.abs(to.x - from.x) > 200) {
      swish();
      this.floydSays(FLOYD_LINES.fly);
    }
    const t = { v: 0 };
    this.tweens.add({
      targets: t,
      v: 1,
      duration: dur,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        this.floydAt.x = Phaser.Math.Linear(from.x, to.x, t.v);
        this.floydAt.y = Phaser.Math.Linear(from.y, to.y, t.v) - Math.sin(PI * t.v) * 50;
      },
    });
    this.tweens.add({ targets: cam, scrollX: p.cx - W / 2, duration: dur, ease: 'Sine.easeInOut' });
    this.time.delayedCall(dur + 30, () => {
      this.flying = false;
      this.floyd.setFlipX(true); // perched, looking at the painting
      this.cur = i;
      this.phase = 'paint';
      this.setPaintUIVisible(true);
      this.refreshMode(false);
      this.floydSays(this.mode === 'free' ? FLOYD_LINES.paint : FLOYD_LINES.numbers);
    });
  }

  // ======================= 3. PAINTING =======================

  private buildPaintUI(): void {
    const pin = <T extends Phaser.GameObjects.GameObject & { setScrollFactor(x: number): T; setDepth(d: number): T }>(o: T) => {
      this.paintUI.push(o.setScrollFactor(0).setDepth(1000));
      return o;
    };
    const tap = (o: Phaser.GameObjects.GameObject, fn: () => void) =>
      o.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        if (this.phase === 'paint') fn();
      });

    this.arrowL = pin(this.add.image(70, PY, 'btnLeft').setScale(0.75));
    this.arrowR = pin(this.add.image(W - 70, PY, 'btnRight').setScale(0.75));
    tap(this.arrowL, () => this.flyTo(this.cur - 1));
    tap(this.arrowR, () => this.flyTo(this.cur + 1));

    const newCards = pin(this.add.image(150, 56, 'btnCards').setScale(0.8));
    tap(newCards, () => {
      pop();
      this.startRound();
    });

    // ✓ "I'm done painting": spell what you painted.
    this.doneBtn = pin(
      this.add.container(W - 80, 170, [
        this.add.circle(0, 0, 48, 0x66bb6a).setStrokeStyle(6, 0xffffff),
        this.add.text(0, 2, '✓', textStyle(60, '#ffffff', '#2e7d32')).setOrigin(0.5),
      ]).setSize(96, 96),
    );
    pinAll(this.doneBtn);
    tap(this.doneBtn, () => {
      pop();
      this.spellPainting(this.paintings[this.cur]);
    });

    // Mode buttons: 🖌 free painting and 123 paint-by-numbers.
    this.brushBtn = pin(this.add.container(1075, 650, [this.add.image(0, 0, 'btnBrush')]).setSize(96, 96));
    this.numBtn = pin(
      this.add.container(1185, 650, [
        this.add.circle(0, 0, 46, 0xffffff, 0.92),
        this.add.text(0, 2, '123', textStyle(32, '#5d4037', '#ffffff')).setOrigin(0.5),
      ]).setSize(96, 96),
    );
    pinAll(this.brushBtn);
    pinAll(this.numBtn);
    tap(this.brushBtn, () => this.setMode('free'));
    tap(this.numBtn, () => this.setMode('numbers'));
  }

  private setPaintUIVisible(v: boolean): void {
    for (const o of this.paintUI) (o as unknown as Phaser.GameObjects.Components.Visible).setVisible(v);
    this.palette?.setVisible(v);
    if (v) {
      this.arrowL.setVisible(this.cur > 0);
      this.arrowR.setVisible(this.cur < this.paintings.length - 1);
      const p = this.paintings[this.cur];
      this.doneBtn.setVisible(!!p && !p.spelled);
      if (p && !p.spelled) {
        this.tweens.killTweensOf(this.doneBtn);
        this.doneBtn.setScale(1);
        this.tweens.add({ targets: this.doneBtn, scale: 1.1, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      }
    }
  }

  private setMode(m: 'free' | 'numbers'): void {
    if (this.mode === m) return;
    this.mode = m;
    pop();
    this.refreshMode(true);
  }

  /** Update the palette, the mode buttons and the number labels for the current painting. */
  private refreshMode(announce: boolean): void {
    const free = this.mode === 'free';
    this.brushBtn.setAlpha(free ? 1 : 0.55).setScale(free ? 1.1 : 0.9);
    this.numBtn.setAlpha(free ? 0.55 : 1).setScale(free ? 0.9 : 1.1);
    for (const p of this.paintings) p.labels.forEach((l, i) => l.setVisible(!free && !p.filled[i]));
    if (!free) this.numColor = this.firstUnfinishedNumber() ?? 1;
    this.buildPalette();
    if (announce) this.floydSays(free ? FLOYD_LINES.paint : FLOYD_LINES.numbers);
  }

  private firstUnfinishedNumber(): number | undefined {
    const p = this.paintings[this.cur];
    const r = p.pic.regions.find((_reg, i) => !p.filled[i]);
    return r?.n;
  }

  private buildPalette(): void {
    this.palette?.destroy();
    const c = (this.palette = this.add.container(0, 0).setScrollFactor(0).setDepth(1000));
    const pot = (x: number, color: number, r: number, selected: boolean, label: string | null, onTap: () => void) => {
      const ring = this.add.circle(x, 650, r + 6, selected ? 0xffeb3b : 0xffffff);
      const dot = this.add.circle(x, 650, r, color);
      const parts: Phaser.GameObjects.GameObject[] = [ring, dot];
      if (label) parts.push(this.add.text(x, 652, label, textStyle(38, '#ffffff', '#3e2723')).setOrigin(0.5));
      const group = this.add.container(0, 0, parts);
      if (selected) group.setY(-8);
      dot.setInteractive({ useHandCursor: true }).on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        if (this.phase !== 'paint') return;
        pop();
        onTap();
        this.buildPalette();
      });
      c.add(group);
      return group;
    };
    if (this.mode === 'free') {
      FREE_COLORS.forEach((col, i) => pot(192 + i * 92, col, 34, i === this.freeColor, null, () => (this.freeColor = i)));
    } else {
      const p = this.paintings[this.cur];
      const n = p.pic.colors.length;
      p.pic.colors.forEach((col, i) => {
        const num = i + 1;
        const finished = p.pic.regions.every((reg, j) => reg.n !== num || p.filled[j]);
        const g = pot(560 + (i - (n - 1) / 2) * 130, col, 42, num === this.numColor, String(num), () => {
          this.numColor = num;
          this.pulseLabels(num);
        });
        if (finished) g.setAlpha(0.45);
      });
    }
    pinAll(c);
  }

  private pulseLabels(num: number): void {
    const p = this.paintings[this.cur];
    p.labels.forEach((l, i) => {
      if (p.pic.regions[i].n === num && !p.filled[i]) this.tweens.add({ targets: l, scale: { from: 1.6, to: 1 }, duration: 400, ease: 'Back.easeOut' });
    });
  }

  private inCanvas(x: number, y: number): boolean {
    const p = this.paintings[this.cur];
    return !!p && Math.abs(x - p.cx) < 280 && Math.abs(y - PY) < 210;
  }

  private paintDot(x: number, y: number): void {
    const p = this.paintings[this.cur];
    p.rt.draw('brushDot', x - (p.cx - 280) - 18, y - (PY - 210) - 18, 1, FREE_COLORS[this.freeColor]);
  }

  private paintLine(x: number, y: number): void {
    const s = this.stroke!;
    const d = Math.hypot(x - s.x, y - s.y);
    const steps = Math.max(1, Math.ceil(d / 6));
    for (let i = 1; i <= steps; i++) this.paintDot(s.x + ((x - s.x) * i) / steps, s.y + ((y - s.y) * i) / steps);
    this.stroke = { x, y };
  }

  /** Paint-by-numbers tap: fill the area if its number matches the chosen pot. */
  private tapNumber(x: number, y: number): void {
    const p = this.paintings[this.cur];
    const lx = (x - (p.cx - 280)) / PAINT_SCALE;
    const ly = (y - (PY - 210)) / PAINT_SCALE;
    const regs = p.pic.regions;
    let hit = -1;
    for (let i = regs.length - 1; i >= 0; i--) {
      if (contains(regs[i].s, lx, ly)) {
        hit = i;
        break;
      }
    }
    const fits = (i: number) => i >= 0 && !p.filled[i] && regs[i].n === this.numColor;
    let target = fits(hit) ? hit : -1;
    if (target < 0 && (hit < 0 || p.filled[hit])) {
      // Little fingers: a near miss on a small area with the right number still counts
      // (only when the tap didn't land inside another area that still needs painting).
      for (let i = regs.length - 1; i >= 0 && target < 0; i--) {
        if (!fits(i)) continue;
        for (let a = 0; a < 8; a++) {
          if (contains(regs[i].s, lx + Math.cos((a * PI) / 4) * NUMBER_ASSIST, ly + Math.sin((a * PI) / 4) * NUMBER_ASSIST)) {
            target = i;
            break;
          }
        }
      }
    }
    if (target >= 0) return this.fillRegion(target);
    if (hit >= 0 && !p.filled[hit]) {
      // Wrong number: show which number it needs, and bounce that pot.
      const need = regs[hit].n;
      const potGroup = this.palette?.list[need - 1] as C | undefined;
      if (potGroup) this.tweens.add({ targets: potGroup, y: potGroup.y - 24, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
      const l = p.labels[hit];
      this.tweens.add({ targets: l, scale: { from: 1.8, to: 1 }, duration: 450, ease: 'Back.easeOut' });
      floatText(this, l.x, l.y - 30, String(need), 44, '#ffeb3b');
    }
  }

  private fillRegion(i: number): void {
    const p = this.paintings[this.cur];
    const reg = p.pic.regions[i];
    p.filled[i] = true;
    drawShape(p.fills.fillStyle(p.pic.colors[reg.n - 1]), reg.s, p.cx - 280, PY - 210, PAINT_SCALE, true);
    p.labels[i].setVisible(false);
    const [lx, ly] = centre(reg.s);
    sparkleBurst(this, p.cx - 280 + lx * PAINT_SCALE, PY - 210 + ly * PAINT_SCALE, p.pic.colors[reg.n - 1]);
    note(67 + reg.n * 2, 0.4);
    this.tweens.add({ targets: this.floydAt, y: this.floydAt.y - 18, duration: 140, yoyo: true, ease: 'Quad.easeOut' });
    if (p.filled.every(Boolean)) return this.finished(p);
    // Colour all used up? Move on to the next number.
    if (p.pic.regions.every((r, j) => r.n !== this.numColor || p.filled[j])) this.numColor = this.firstUnfinishedNumber() ?? 1;
    this.buildPalette();
  }

  private finished(p: Painting): void {
    this.buildPalette();
    if (p.done) return;
    p.done = true;
    this.score++;
    this.setScore(this.score);
    yay();
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 130, () => sparkleBurst(this, p.cx + Phaser.Math.Between(-260, 260), PY + Phaser.Math.Between(-190, 190), Phaser.Utils.Array.GetRandom(p.pic.colors)));
    }
    this.tweens.add({ targets: this.floyd, angle: { from: 0, to: -360 }, duration: 800, ease: 'Cubic.easeOut' });
    this.floydSays(FLOYD_LINES.done);
    // Then: spell what she painted.
    this.time.delayedCall(1800, () => {
      if (this.phase === 'paint' && this.paintings[this.cur] === p) this.spellPainting(p);
    });
  }

  // ---------- input routing ----------

  private onDown(p: Phaser.Input.Pointer): void {
    if (this.phase === 'pick') {
      const pc = this.picAt(p.x, p.y);
      if (pc) this.choosePicture(pc);
      return;
    }
    if (this.phase !== 'paint' || !this.inCanvas(p.worldX, p.worldY)) return;
    if (this.mode === 'numbers') return this.tapNumber(p.worldX, p.worldY);
    this.stroke = { x: p.worldX, y: p.worldY };
    this.paintDot(p.worldX, p.worldY);
  }

  private onMove(p: Phaser.Input.Pointer): void {
    if (this.phase === 'paint' && this.stroke && p.isDown) this.paintLine(p.worldX, p.worldY);
  }

  private onUp(): void {
    this.stroke = undefined;
  }
}

import Phaser from 'phaser';
import { pop, bonk, skitter, yay, ding, chop, swish } from '../audio/sfx';
import { COLORS, SUSHI_LINES, pick } from '../game/characters';
import { playMusic } from '../audio/music';
import { W, H, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, gradientBackground, textStyle, SpeechBubble } from '../game/ui';

// Sushi-cat's kitchen, in two parts:
//  1. CATCH: ingredients tumble from the sky. Slide your finger to move Sushi-cat and catch
//     what the recipe card shows. Wrong ones bounce off her head; spiders make her dizzy.
//  2. COOK: when the card is full, make the meal step by step by dragging a finger along
//     dotted lines (a glowing star leads the way): stir the rice, chop, spread, roll, slice…
//     Besides sushi there's pizza (roll the dough, swirl the sauce, sprinkle cheese, bake, cut),
//     fries & nuggets (chop, shake the fryer, shape nuggets, squiggle ketchup) and
//     mac & cheese (boil, grate, pour the milk, stir).
//     Wandering off the line just pauses — there's no timer and nothing to get wrong.
// The finished meal goes on the plate, then it's back to catching.

// ---------- tunables ----------
const TRACE_TOLERANCE = 90; // how far (px) a finger can be from the dotted line and still count
const TRACE_LOOKAHEAD = 180; // how far ahead along the line a finger can "catch up"
const HINT_IDLE_MS = 5000; // no progress this long → the star shows the way
const DROP_EVERY_MS = 1100;
const SPIDER_EVERY_MS = 7000;

type Meal = 'roll' | 'nigiri' | 'pizza' | 'fries' | 'mac';
interface Recipe {
  name: string;
  items: string[];
  meal: Meal;
  weight: number; // higher = shows up more often (shrimp is the favorite!)
}

export const RECIPES: Recipe[] = [
  { name: 'Shrimp Roll!', items: ['rice', 'nori', 'shrimp'], meal: 'roll', weight: 4 },
  { name: 'Shrimp & Avocado!', items: ['rice', 'shrimp', 'avocado'], meal: 'roll', weight: 3 },
  { name: 'Shrimp Nigiri!', items: ['rice', 'shrimp', 'shrimp'], meal: 'nigiri', weight: 3 },
  { name: 'Salmon Roll!', items: ['rice', 'nori', 'salmon'], meal: 'roll', weight: 1 },
  { name: 'Cucumber Roll!', items: ['rice', 'nori', 'cucumber'], meal: 'roll', weight: 1 },
  { name: 'Rainbow Roll!', items: ['rice', 'salmon', 'avocado'], meal: 'roll', weight: 1 },
  { name: 'Salmon Nigiri!', items: ['rice', 'salmon', 'salmon'], meal: 'nigiri', weight: 1 },
  // Her other favourites
  { name: 'Pizza!', items: ['dough', 'tomato', 'cheese'], meal: 'pizza', weight: 4 },
  { name: 'Fries & Nuggets!', items: ['potato', 'chicken', 'tomato'], meal: 'fries', weight: 4 },
  { name: 'Mac & Cheese!', items: ['macaroni', 'cheese', 'milk'], meal: 'mac', weight: 4 },
];
// What falls from the sky: sushi things for sushi recipes, comfort-food things for the others.
const SUSHI_ITEMS = ['rice', 'nori', 'shrimp', 'salmon', 'avocado', 'cucumber'];
const COMFORT_ITEMS = ['dough', 'tomato', 'cheese', 'potato', 'chicken', 'macaroni', 'milk'];
const isSushi = (m: Meal) => m === 'roll' || m === 'nigiri';
const CAT_Y = H - 130;
const FLOOR_Y = H - 40;
const PLATE_X = 255; // plate of finished meals, top-left next to the home button
const PLATE_Y = 92;
const PLATE_MAX = 8; // when the plate is full, it gets eaten ("Yum yum!") and starts over
const BX = 720; // middle of the cutting board while cooking
const BY = 440;
const COOK_CAT_X = 150; // Sushi-cat watches from here while you cook

// Colours of each filling as seen in a sliced roll / on top of nigiri.
const FILLING_COLORS: Record<string, number> = {
  shrimp: COLORS.shrimp,
  salmon: 0xff7043,
  avocado: 0xc5e1a5,
  cucumber: 0x66bb6a,
};

type Img = Phaser.Physics.Arcade.Image;
type V = Phaser.Math.Vector2;
const V2 = (x: number, y: number) => new Phaser.Math.Vector2(x, y);
interface Slot {
  key: string;
  filled: boolean;
  icon: Phaser.GameObjects.Image;
}
interface Trace {
  pts: V[]; // dense points along the line
  s: number[]; // distance along the line at each point
  total: number;
  t: number; // how far she's traced
  dots: Phaser.GameObjects.Graphics;
  star: Phaser.GameObjects.Image;
  tool?: Phaser.GameObjects.Image;
  onProgress?: (f: number) => void;
  resolve: () => void;
  lastProgressAt: number;
  lastHintAt: number;
  armed: boolean; // each line needs its own finger press, so one drag can't do two cuts
}

// ---------- dotted-line shapes ----------

function line(ax: number, ay: number, bx: number, by: number): V[] {
  const n = Math.max(2, Math.ceil(Math.hypot(bx - ax, by - ay) / 4));
  return Array.from({ length: n + 1 }, (_, i) => V2(ax + ((bx - ax) * i) / n, ay + ((by - ay) * i) / n));
}
function polyline(pts: [number, number][]): V[] {
  const out: V[] = [];
  for (let i = 0; i < pts.length - 1; i++) out.push(...line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]).slice(i ? 1 : 0));
  return out;
}
/** Clockwise circle starting at the top. */
function circle(cx: number, cy: number, r: number, turns: number): V[] {
  const n = Math.ceil((TWO_PI * r * turns) / 4);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (TWO_PI * turns * i) / n;
    return V2(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  });
}
const TWO_PI = Math.PI * 2;
/** A spiral from radius r0 out to r1, starting at the top, clockwise. */
function spiral(cx: number, cy: number, r0: number, r1: number, turns: number): V[] {
  const n = Math.ceil((TWO_PI * r1 * turns) / 5);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = -Math.PI / 2 + (TWO_PI * turns * i) / n;
    const r = r0 + ((r1 - r0) * i) / n;
    return V2(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
  });
}
/** A wavy line from x0 to x1 around height y. */
function wave(x0: number, x1: number, y: number, amp: number, waves: number): V[] {
  const n = Math.ceil(Math.abs(x1 - x0) / 4);
  return Array.from({ length: n + 1 }, (_, i) => V2(x0 + ((x1 - x0) * i) / n, y + Math.sin((i / n) * waves * TWO_PI) * amp));
}
function mix(a: number, b: number, f: number): number {
  const c = Phaser.Display.Color.Interpolate.ColorWithColor(Phaser.Display.Color.ValueToColor(a), Phaser.Display.Color.ValueToColor(b), 100, Phaser.Math.Clamp(f, 0, 1) * 100);
  return Phaser.Display.Color.GetColor(c.r, c.g, c.b);
}
const wait = (scene: Phaser.Scene, ms: number) => new Promise<void>((res) => scene.time.delayedCall(ms, res));

export class SushiCatScene extends Phaser.Scene {
  private cat!: Img;
  private bubble!: SpeechBubble;
  private items!: Phaser.Physics.Arcade.Group;
  private spiders!: Phaser.Physics.Arcade.Group;
  private slots: Slot[] = [];
  private card!: Phaser.GameObjects.Container;
  private cardTitle!: Phaser.GameObjects.Text;
  private recipe!: Recipe;
  private targetX = W / 2;
  private dizzyUntil = 0;
  private meals = 0;
  private phase: 'catch' | 'cook' = 'catch';
  private plate: Phaser.GameObjects.Container[] = [];
  private setScore!: (n: number) => void;
  // cooking
  private board?: Phaser.GameObjects.Container; // everything on the cutting board (cleared between meals)
  private stepLabel!: Phaser.GameObjects.Text;
  private tr?: Trace;

  constructor() {
    super({ key: 'SushiCat', physics: { arcade: { gravity: { x: 0, y: 600 } } } });
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.slots = [];
    this.meals = 0;
    this.dizzyUntil = 0;
    this.targetX = W / 2;
    this.phase = 'catch';
    this.plate = [];
    this.board = undefined;
    this.tr = undefined;

    gradientBackground(this, 0xfff3e0, 0xffcc80);
    const g = this.add.graphics().setDepth(-10);
    g.fillStyle(0xbcaaa4).fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    g.fillStyle(0xd7ccc8).fillRect(0, FLOOR_Y, W, 10);

    const floor = this.add.rectangle(W / 2, FLOOR_Y + 20, W * 2, 40).setVisible(false);
    this.physics.add.existing(floor, true);

    this.items = this.physics.add.group();
    this.spiders = this.physics.add.group({ allowGravity: false });

    this.cat = this.physics.add.image(W / 2, CAT_Y, 'sushi').setDepth(10);
    (this.cat.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setImmovable(true).setSize(70, 50).setOffset(5, 0);
    this.bubble = new SpeechBubble(this);

    // Phaser passes (single object, group child) here, so the ingredient is the 2nd arg.
    this.physics.add.collider(floor, this.items, (_f, it) => this.landed(it as unknown as Img));
    this.physics.add.overlap(this.cat, this.items, (_c, it) => this.touchItem(it as unknown as Img));
    this.physics.add.overlap(this.cat, this.spiders, (_c, s) => this.touchSpider(s as unknown as Img));

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (this.tr) this.tr.armed = true;
      this.onPointer(p);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.onPointer(p));

    this.buildCard();
    this.buildPlate();
    this.stepLabel = this.add.text(BX, 175, '', textStyle(44, '#ffffff', '#ff9a3c')).setOrigin(0.5).setDepth(700).setVisible(false);
    this.newRecipe();

    this.time.addEvent({ delay: DROP_EVERY_MS, loop: true, callback: () => this.dropIngredient() });
    this.time.addEvent({ delay: SPIDER_EVERY_MS, loop: true, callback: () => this.dropSpider() });

    addHomeButton(this);
    addBlinking(this, this.cat);
    playMusic('sushi');
    // Idle "breathing" so she never looks frozen.
    this.tweens.add({ targets: this.cat, scaleY: 1.04, scaleX: 0.97, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.setScore = addCounter(this, 'roll', 0.7);
    floatText(this, W / 2, H / 2, 'Slide to catch!', 52);
  }

  update(time: number, delta: number): void {
    this.bubble.setPosition(Phaser.Math.Clamp(this.cat.x + 60, 170, W - 170), this.cat.y - 120);
    if (this.phase === 'cook') {
      this.hintIfStuck(time);
      return;
    }
    const keys = this.input.keyboard?.createCursorKeys();
    if (keys?.left.isDown) this.targetX -= delta * 0.8;
    if (keys?.right.isDown) this.targetX += delta * 0.8;
    this.targetX = Phaser.Math.Clamp(this.targetX, 60, W - 60);

    if (this.time.now > this.dizzyUntil) {
      const before = this.cat.x;
      this.cat.x = Phaser.Math.Linear(this.cat.x, this.targetX, 0.18);
      this.cat.setAngle(Phaser.Math.Clamp((this.cat.x - before) * 1.5, -15, 15));
    }
    for (const s of [...this.spiders.getChildren()] as Img[]) if (s.y > H + 80) s.destroy();
  }

  private onPointer(p: Phaser.Input.Pointer): void {
    if (this.phase === 'catch') this.targetX = p.x;
    else if (this.tr?.armed) this.followFinger(p.x, p.y);
  }

  // ======================= 1. CATCH =======================

  private buildCard(): void {
    this.card = this.add.container(W / 2, 90).setDepth(500);
    const bg = this.add.graphics();
    bg.fillStyle(0xffffff, 0.92).fillRoundedRect(-230, -70, 460, 140, 28);
    bg.lineStyle(5, 0xff9a3c).strokeRoundedRect(-230, -70, 460, 140, 28);
    this.cardTitle = this.add.text(0, -44, '', textStyle(30, '#ff9a3c', '#ffffff')).setOrigin(0.5);
    this.card.add([bg, this.cardTitle]);
  }

  private newRecipe(): void {
    for (const s of this.slots) s.icon.destroy();
    const total = RECIPES.reduce((a, r) => a + r.weight, 0);
    let n = Math.random() * total;
    this.recipe = RECIPES.find((r) => (n -= r.weight) < 0) ?? RECIPES[0];
    this.cardTitle.setText(this.recipe.name);
    this.slots = this.recipe.items.map((key, i) => {
      const spot = this.add.circle((i - 1) * 120, 16, 34, 0xffe0b2);
      const icon = this.add.image((i - 1) * 120, 16, key).setAlpha(0.35);
      icon.once('destroy', () => spot.destroy());
      this.card.add([spot, icon]);
      return { key, filled: false, icon };
    });
  }

  private dropIngredient(): void {
    if (this.phase !== 'catch' || this.slots.every((s) => s.filled)) return;
    const needed = this.slots.filter((s) => !s.filled).map((s) => s.key);
    // Mostly drop things we need, so it never feels stuck.
    const pool = isSushi(this.recipe.meal) ? SUSHI_ITEMS : COMFORT_ITEMS;
    const key = needed.length && Math.random() < 0.65 ? Phaser.Utils.Array.GetRandom(needed) : Phaser.Utils.Array.GetRandom(pool);
    const it = this.items.create(Phaser.Math.Between(80, W - 80), -40, key) as Img;
    it.setBounce(0.55).setVelocity(Phaser.Math.Between(-80, 80), 0).setAngularVelocity(Phaser.Math.Between(-120, 120));
    it.setCollideWorldBounds(true);
    it.setMaxVelocity(400, 380); // slow enough for little hands
  }

  private dropSpider(): void {
    if (this.phase !== 'catch') return;
    const x = Phaser.Math.Between(100, W - 100);
    const s = this.spiders.create(x, -40, 'spider') as Img;
    s.body!.setCircle(22, 18, 12);
    s.setVelocityY(150);
    skitter();
  }

  private landed(it: Img): void {
    if (it.getData('fading')) return;
    it.setData('fading', true);
    this.tweens.add({ targets: it, alpha: 0, delay: 1800, duration: 400, onComplete: () => it.destroy() });
  }

  private touchItem(it: Img): void {
    if (this.phase !== 'catch' || !it.active || it.getData('done') || it.body!.velocity.y < 0) return;
    const slot = this.slots.find((s) => !s.filled && s.key === it.texture.key);
    if (!slot) {
      // Not on the recipe: boop it off her head.
      it.setVelocity((it.x < this.cat.x ? -1 : 1) * 220, -380);
      bonk();
      return;
    }
    it.setData('done', true);
    slot.filled = true;
    pop();
    sparkleBurst(this, it.x, it.y, 0xfff1d0);
    if (it.texture.key === 'shrimp') floatText(this, it.x, it.y - 40, 'Shrimp!', 40, '#ff8a65');
    (it.body as Phaser.Physics.Arcade.Body).enable = false;
    const target = slot.icon.getWorldTransformMatrix();
    this.tweens.add({
      targets: it,
      x: target.tx,
      y: target.ty,
      angle: 0,
      duration: 350,
      ease: 'Cubic.easeOut',
      onComplete: () => {
        it.destroy();
        slot.icon.setAlpha(1);
        this.tweens.add({ targets: slot.icon, scale: { from: 1.5, to: 1 }, duration: 200 });
        if (this.slots.every((s) => s.filled) && this.phase === 'catch') void this.cook();
      },
    });
  }

  private touchSpider(s: Img): void {
    if (!s.active) return;
    const now = this.time.now;
    if (now < this.dizzyUntil) return;
    this.dizzyUntil = now + 1000;
    skitter();
    bonk();
    s.setVelocity(s.x < this.cat.x ? -300 : 300, -200);
    (s.body as Phaser.Physics.Arcade.Body).enable = false;
    this.tweens.add({ targets: s, alpha: 0, duration: 600, onComplete: () => s.destroy() });
    this.tweens.add({ targets: this.cat, angle: { from: -20, to: 20 }, duration: 120, yoyo: true, repeat: 3, onComplete: () => this.cat.setAngle(0) });
    floatText(this, this.cat.x, this.cat.y - 90, 'Dizzy!', 40);
  }

  // ======================= 2. COOK =======================

  /** The card is full: clear the kitchen and make the meal, one traced step at a time. */
  private async cook(): Promise<void> {
    this.phase = 'cook';
    const recipe = this.recipe;
    yay();
    // Everything still falling floats away; Sushi-cat steps aside to watch.
    for (const o of [...this.items.getChildren(), ...this.spiders.getChildren()] as Img[]) {
      (o.body as Phaser.Physics.Arcade.Body).enable = false;
      this.tweens.add({ targets: o, alpha: 0, duration: 300, onComplete: () => o.destroy() });
    }
    this.tweens.add({ targets: this.card, alpha: 0, y: 40, duration: 300 });
    this.cat.setAngle(0);
    this.tweens.add({ targets: this.cat, x: COOK_CAT_X, duration: 500, ease: 'Sine.easeInOut' });
    this.bubble.say(pick(SUSHI_LINES.cook));

    // The cutting board
    this.board = this.add.container(0, 0).setDepth(600);
    const wood = this.add.graphics();
    wood.fillStyle(0x000000, 0.12).fillRoundedRect(BX - 352, BY - 202, 712, 432, 36);
    wood.fillStyle(0xdeb887).fillRoundedRect(BX - 360, BY - 215, 720, 430, 36);
    wood.lineStyle(3, 0xc49a6c, 0.6);
    for (let y = BY - 180; y < BY + 200; y += 46) wood.lineBetween(BX - 330, y, BX + 330, y + 6);
    this.board.add(wood);
    this.board.setAlpha(0);
    this.tweens.add({ targets: this.board, alpha: 1, duration: 300 });
    await wait(this, 700);

    let pieces: Phaser.GameObjects.Container[];
    if (recipe.meal === 'pizza') pieces = await this.makePizza();
    else if (recipe.meal === 'fries') pieces = await this.makeFries();
    else if (recipe.meal === 'mac') pieces = await this.makeMac();
    else pieces = await this.makeSushi(recipe);
    await this.serve(pieces, recipe);
  }

  private async makeSushi(recipe: Recipe): Promise<Phaser.GameObjects.Container[]> {
    const fillings = [...new Set(recipe.items.filter((k) => k !== 'rice' && k !== 'nori'))];
    let pieces: Phaser.GameObjects.Container[];
    await this.stirRice();
    for (const f of fillings) await this.chopIt(f);
    if (recipe.meal === 'roll') {
      await this.spreadRice();
      await this.addFillings(fillings);
      await this.rollUp();
      pieces = await this.sliceRoll(fillings);
    } else {
      await this.shapeRice();
      pieces = await this.topWithFish(fillings[0]);
    }
    return pieces;
  }

  // ---------- tracing a dotted line ----------

  /** Show a dotted line and wait until she has traced it with her finger. */
  private trace(pts: V[], opts: { tool?: string; toolOrigin?: [number, number]; onProgress?: (f: number) => void } = {}): Promise<void> {
    return new Promise((resolve) => {
      const s = [0];
      for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Phaser.Math.Distance.BetweenPoints(pts[i - 1], pts[i]));
      const dots = this.add.graphics().setDepth(650);
      const star = this.add.image(pts[0].x, pts[0].y, 'sparkle').setDepth(660).setScale(2.4).setTint(0xffeb3b);
      this.tweens.add({ targets: star, scale: 3.2, angle: 45, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      const tool = opts.tool
        ? this.add.image(pts[0].x, pts[0].y, opts.tool).setDepth(655).setOrigin(...(opts.toolOrigin ?? [0.5, 0.5]))
        : undefined;
      this.tr = { pts, s, total: s[s.length - 1], t: 0, dots, star, tool, onProgress: opts.onProgress, resolve, lastProgressAt: this.time.now, lastHintAt: 0, armed: false };
      this.drawDots();
    });
  }

  private drawDots(): void {
    const tr = this.tr!;
    tr.dots.clear();
    let i = 0;
    for (let d = 0; d <= tr.total; d += 24) {
      while (i < tr.s.length - 1 && tr.s[i] < d) i++;
      const p = tr.pts[i];
      const done = d <= tr.t;
      tr.dots.fillStyle(done ? 0xff9a3c : 0xffffff, done ? 1 : 0.95).fillCircle(p.x, p.y, done ? 9 : 7);
      if (!done) tr.dots.lineStyle(3, 0x8d6e63, 0.8).strokeCircle(p.x, p.y, 7);
    }
    // A little arrowhead at the end shows which way to go.
    const n = tr.pts.length;
    const end = tr.pts[n - 1];
    const before = tr.pts[Math.max(0, n - 6)];
    const a = Math.atan2(end.y - before.y, end.x - before.x);
    tr.dots.fillStyle(0xffffff).fillTriangle(
      end.x + Math.cos(a) * 22, end.y + Math.sin(a) * 22,
      end.x + Math.cos(a + 2.3) * 18, end.y + Math.sin(a + 2.3) * 18,
      end.x + Math.cos(a - 2.3) * 18, end.y + Math.sin(a - 2.3) * 18,
    );
  }

  /** Finger moved: if it's near the line just ahead of where she's got to, move along. */
  private followFinger(x: number, y: number): void {
    const tr = this.tr!;
    // The spot on the line (just ahead of her progress) closest to her finger.
    let best = tr.t;
    let bestD = TRACE_TOLERANCE ** 2;
    let i = 0;
    while (i < tr.s.length && tr.s[i] < tr.t) i++;
    for (; i < tr.s.length && tr.s[i] <= tr.t + TRACE_LOOKAHEAD; i++) {
      const p = tr.pts[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) [best, bestD] = [tr.s[i], d];
    }
    if (best <= tr.t) return;
    tr.t = best;
    tr.lastProgressAt = this.time.now;
    const at = this.pointAt(tr.t);
    tr.star.setPosition(at.x, at.y);
    tr.tool?.setPosition(at.x, at.y);
    this.drawDots();
    tr.onProgress?.(Math.min(1, tr.t / tr.total));
    if (tr.t >= tr.total - Math.max(30, tr.total * 0.05)) this.finishTrace(); // close enough to the end counts
  }

  private pointAt(d: number): V {
    const tr = this.tr!;
    let i = 0;
    while (i < tr.s.length - 1 && tr.s[i] < d) i++;
    return tr.pts[i];
  }

  private finishTrace(): void {
    const tr = this.tr!;
    this.tr = undefined;
    tr.onProgress?.(1);
    const end = tr.pts[tr.pts.length - 1];
    ding();
    sparkleBurst(this, end.x, end.y, 0xffeb3b);
    this.tweens.killTweensOf(tr.star);
    tr.dots.destroy();
    tr.star.destroy();
    tr.tool?.destroy();
    this.tweens.add({ targets: this.cat, y: CAT_Y - 40, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
    tr.resolve();
  }

  /** Stuck for a while: a ghost star zooms along the next bit of line to show the way. */
  private hintIfStuck(time: number): void {
    const tr = this.tr;
    if (!tr || time - tr.lastProgressAt < HINT_IDLE_MS || time - tr.lastHintAt < 2500) return;
    if (tr.lastHintAt === 0 || time - tr.lastHintAt > 10000) this.bubble.say(pick(SUSHI_LINES.follow));
    tr.lastHintAt = time;
    const from = this.pointAt(tr.t);
    const ghost = this.add.image(from.x, from.y, 'sparkle').setDepth(659).setScale(2).setTint(0xffffff);
    const counter = { d: tr.t };
    this.tweens.add({
      targets: counter,
      d: Math.min(tr.total, tr.t + 260),
      duration: 1000,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (this.tr !== tr) return;
        const p = this.pointAt(counter.d);
        ghost.setPosition(p.x, p.y);
      },
      onComplete: () => ghost.destroy(),
    });
    this.tweens.add({ targets: ghost, alpha: { from: 1, to: 0.2 }, duration: 1000 });
  }

  private step(label: string, line: string[]): void {
    this.stepLabel.setText(label).setVisible(true);
    this.tweens.add({ targets: this.stepLabel, scale: { from: 1.3, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    this.bubble.say(pick(line));
  }

  private onBoard<T extends Phaser.GameObjects.GameObject>(o: T): T {
    this.board!.add(o);
    return o;
  }

  private clearBoard(keep: Phaser.GameObjects.GameObject[] = []): void {
    for (const o of [...this.board!.list]) if (o !== this.board!.list[0] && !keep.includes(o)) o.destroy();
  }

  // ---------- the cooking steps ----------

  /** A pot seen from above: stir in a circle and the water turns into fluffy rice. */
  private async stirRice(): Promise<void> {
    this.step('Stir!', SUSHI_LINES.stir);
    const pot = this.onBoard(this.add.graphics());
    pot.fillStyle(0x546e7a).fillRoundedRect(BX - 215, BY - 22, 60, 44, 12).fillRoundedRect(BX + 155, BY - 22, 60, 44, 12);
    pot.fillStyle(0x90a4ae).fillCircle(BX, BY, 170);
    pot.fillStyle(0x607d8b).fillCircle(BX, BY, 150);
    const WATER = Phaser.Display.Color.ValueToColor(0x81d4fa);
    const RICE = Phaser.Display.Color.ValueToColor(0xfffdf5);
    const inside = this.onBoard(this.add.circle(BX, BY, 140, 0x81d4fa));
    const grains = this.onBoard(this.add.graphics()).setAlpha(0);
    const r = new Phaser.Math.RandomDataGenerator(['rice']);
    for (let i = 0; i < 90; i++) {
      const a = r.angle() * (Math.PI / 180);
      const d = Math.sqrt(r.frac()) * 125;
      grains.fillStyle(0xeeeeee).fillEllipse(BX + Math.cos(a) * d, BY + Math.sin(a) * d, 9, 5);
    }
    let bubbleAt = 0;
    await this.trace(circle(BX, BY, 85, 1.25), {
      tool: 'spoon',
      toolOrigin: [0.5, 0.8],
      onProgress: (f) => {
        const c = Phaser.Display.Color.Interpolate.ColorWithColor(WATER, RICE, 100, f * 100);
        inside.setFillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b));
        grains.setAlpha(f);
        if (f - bubbleAt > 0.08) {
          bubbleAt = f;
          pop();
          this.puff(BX + Phaser.Math.Between(-100, 100), BY + Phaser.Math.Between(-100, 100));
        }
      },
    });
    floatText(this, BX, BY - 60, 'Fluffy rice!', 44, '#ffffff');
    await wait(this, 700);
    this.clearBoard();
  }

  /** A big ingredient on the board: cut along each dotted line and it falls apart in pieces. */
  private async chopIt(key: string): Promise<void> {
    this.step('Chop!', SUSHI_LINES.chop);
    const food = this.onBoard(this.add.image(BX, BY, key).setScale(3));
    const w = food.displayWidth;
    const h = food.displayHeight;
    const cuts = [1 / 3, 2 / 3];
    const marks = this.onBoard(this.add.graphics());
    for (const c of cuts) {
      const x = BX - w / 2 + w * c;
      await this.trace(line(x, BY - h / 2 - 50, x, BY + h / 2 + 50), { tool: 'knife', toolOrigin: [0.5, 1] });
      chop();
      marks.lineStyle(4, 0xffffff, 0.8).lineBetween(x, BY - h / 2, x, BY + h / 2);
      this.tweens.add({ targets: food, y: BY + 6, duration: 60, yoyo: true });
    }
    // Split into real pieces: copies of the picture, each cropped to one slice.
    marks.destroy();
    food.setVisible(false);
    const fw = food.frame.width;
    const fh = food.frame.height;
    const edges = [0, ...cuts, 1];
    for (let i = 0; i < edges.length - 1; i++) {
      const piece = this.onBoard(this.add.image(BX, BY, key).setScale(3));
      piece.setCrop(fw * edges[i], 0, fw * (edges[i + 1] - edges[i]), fh);
      this.tweens.add({ targets: piece, x: BX + (i - 1) * 50, angle: (i - 1) * 8, duration: 300, ease: 'Back.easeOut' });
      this.tweens.add({ targets: piece, y: BY - 30, duration: 150, yoyo: true, delay: i * 60 });
    }
    pop();
    if (key === 'shrimp') floatText(this, BX, BY - 120, 'Shrimp!', 44, '#ff8a65');
    await wait(this, 900);
    this.clearBoard();
  }

  /** Nori on the bamboo mat: zigzag across and the rice spreads along with your finger. */
  private async spreadRice(): Promise<void> {
    this.step('Spread!', SUSHI_LINES.spread);
    this.onBoard(this.add.image(BX, BY, 'mat').setScale(1.45));
    this.onBoard(this.add.rectangle(BX, BY - 110, 360, 220, 0x1b5e20).setOrigin(0.5, 0)).setName('nori');
    const rice = this.onBoard(this.add.rectangle(BX - 170, BY - 100, 340, 200, 0xfffdf5).setOrigin(0, 0).setScale(0, 1)).setName('rice');
    const zig: [number, number][] = [];
    for (let i = 0; i <= 6; i++) zig.push([BX - 160 + i * 53, i % 2 ? BY + 75 : BY - 75]);
    await this.trace(polyline(zig), {
      tool: 'spoon',
      toolOrigin: [0.5, 0.8],
      onProgress: (f) => {
        rice.setScale(f, 1);
        if (Math.random() < 0.15) swish();
      },
    });
    await wait(this, 400);
  }

  /** The chopped fillings hop onto the rice by themselves. */
  private async addFillings(fillings: string[]): Promise<void> {
    fillings.forEach((k, i) => {
      const icon = this.onBoard(this.add.image(BX + (i - (fillings.length - 1) / 2) * 90, BY - 260, k).setScale(1.3)).setName('filling');
      this.time.delayedCall(i * 180, () => {
        this.tweens.add({ targets: icon, y: BY + 10, duration: 380, ease: 'Bounce.easeOut' });
        pop();
      });
    });
    await wait(this, 600 + fillings.length * 180);
  }

  /** Swipe up the mat and it rolls up into a log as you go. */
  private async rollUp(): Promise<void> {
    this.step('Roll!', SUSHI_LINES.roll);
    const list = this.board!.list as Phaser.GameObjects.GameObject[];
    const nori = list.find((o) => o.name === 'nori') as Phaser.GameObjects.Rectangle;
    const rice = list.find((o) => o.name === 'rice') as Phaser.GameObjects.Rectangle;
    const fills = list.filter((o) => o.name === 'filling') as Phaser.GameObjects.Image[];
    const log = this.onBoard(this.add.image(BX, BY + 110, 'sushiLog').setScale(1.55, 0.5));
    const top = BY - 110;
    await this.trace(line(BX, BY + 140, BX, BY - 140), {
      onProgress: (f) => {
        const edge = BY + 110 - f * 200; // where the rolled-up part has got to
        nori.setScale(1, Math.max(0, (edge - top) / 220));
        rice.setScale(1, Math.max(0, (edge - top - 10) / 200));
        for (const fi of fills) fi.setVisible(fi.y < edge - 20);
        log.setPosition(BX, edge).setScale(1.55, 0.5 + f * 0.7);
        if (Math.random() < 0.12) swish();
      },
    });
    this.clearBoard([log]);
    this.tweens.add({ targets: log, y: BY, scaleY: 1.55, duration: 300, ease: 'Back.easeOut' });
    await wait(this, 500);
  }

  /** Cut the log along three lines; it falls into four round slices. */
  private async sliceRoll(fillings: string[]): Promise<Phaser.GameObjects.Container[]> {
    this.step('Cut!', SUSHI_LINES.slice);
    const log = this.board!.list.find((o) => (o as Phaser.GameObjects.Image).texture?.key === 'sushiLog') as Phaser.GameObjects.Image;
    const w = log.displayWidth;
    const cuts = [0.25, 0.5, 0.75];
    const marks = this.onBoard(this.add.graphics());
    for (const c of cuts) {
      const x = BX - w / 2 + w * c;
      await this.trace(line(x, BY - 110, x, BY + 110), { tool: 'knife', toolOrigin: [0.5, 1] });
      chop();
      marks.lineStyle(5, 0xfffdf5).lineBetween(x, BY - 52, x, BY + 52);
    }
    marks.destroy();
    log.setVisible(false);
    const pieces: Phaser.GameObjects.Container[] = [];
    for (let i = 0; i < 4; i++) {
      const piece = this.makePiece(BX + (i - 1.5) * 95, BY, fillings).setDepth(670).setScale(0, 1.3);
      this.tweens.add({ targets: piece, scaleX: 1.3, duration: 260, delay: i * 90, ease: 'Back.easeOut' });
      this.time.delayedCall(i * 90, pop);
      pieces.push(piece);
    }
    await wait(this, 700);
    return pieces;
  }

  /** A ball of rice: trace around it and it pats into a nigiri shape. */
  private async shapeRice(): Promise<void> {
    this.step('Shape!', SUSHI_LINES.shape);
    const ball = this.onBoard(this.add.ellipse(BX, BY, 150, 150, 0xfffdf5).setStrokeStyle(4, 0xeeeeee));
    await this.trace(circle(BX, BY, 120, 1), {
      onProgress: (f) => {
        ball.setScale(1 + f * 0.5, 1 - f * 0.4);
        if (Math.random() < 0.1) pop();
      },
    });
    // It splits into two little rice beds.
    ball.destroy();
    for (const dx of [-110, 110]) {
      const bed = this.onBoard(this.add.ellipse(BX, BY + 30, 150, 70, 0xfffdf5).setStrokeStyle(4, 0xeeeeee)).setName('bed');
      this.tweens.add({ targets: bed, x: BX + dx, duration: 300, ease: 'Back.easeOut' });
    }
    await wait(this, 500);
  }

  /** Drag the fish slices across onto the rice. */
  private async topWithFish(fish: string): Promise<Phaser.GameObjects.Container[]> {
    this.step('On top!', SUSHI_LINES.top);
    const color = FILLING_COLORS[fish] ?? COLORS.shrimp;
    const start = V2(BX - 250, BY - 140);
    const slices = [-110, 110].map((dx, i) => {
      const s = this.add.container(start.x + i * 30, start.y + i * 20, [this.fishSlice(color)]).setDepth(640).setScale(1.3);
      this.board!.add(s);
      return { s, from: V2(s.x, s.y), to: V2(BX + dx, BY + 2) };
    });
    await this.trace(line(start.x + 60, start.y, BX, BY), {
      onProgress: (f) => {
        for (const { s, from, to } of slices) s.setPosition(Phaser.Math.Linear(from.x, to.x, f), Phaser.Math.Linear(from.y, to.y, f));
      },
    });
    this.clearBoard();
    const pieces = [-110, 110].map((dx, i) => {
      const p = this.makeNigiri(BX + dx, BY + 10, fish).setDepth(670).setScale(1.9);
      this.time.delayedCall(i * 90, pop);
      return p;
    });
    await wait(this, 500);
    return pieces;
  }

  // ---------- pizza ----------

  private async makePizza(): Promise<Phaser.GameObjects.Container[]> {
    // Roll the dough out flat: back and forth with the rolling pin.
    this.step('Roll!', SUSHI_LINES.rollDough);
    const crust = this.onBoard(this.add.circle(BX, BY, 60, 0xf3d9a4).setStrokeStyle(8, 0xe0c08a));
    await this.trace(polyline([[BX - 160, BY - 70], [BX + 160, BY - 35], [BX - 160, BY], [BX + 160, BY + 35], [BX - 160, BY + 70]]), {
      tool: 'rollingPin',
      onProgress: (f) => crust.setRadius(60 + f * 90),
    });
    // Swirl the sauce on, from the middle out.
    this.step('Sauce!', SUSHI_LINES.sauce);
    const sauce = this.onBoard(this.add.circle(BX, BY, 6, 0xd84315));
    await this.trace(spiral(BX, BY, 8, 118, 2.2), { tool: 'spoon', toolOrigin: [0.5, 0.8], onProgress: (f) => sauce.setRadius(8 + f * 120) });
    // Sprinkle cheese across it.
    this.step('Cheese!', SUSHI_LINES.cheese);
    const r = new Phaser.Math.RandomDataGenerator(['pizza']);
    const bits = Array.from({ length: 80 }, () => {
      const a = r.angle() * (Math.PI / 180);
      const d = Math.sqrt(r.frac()) * 115;
      const bit = this.onBoard(this.add.rectangle(BX + Math.cos(a) * d, BY + Math.sin(a) * d, 14, 6, 0xffe082).setAngle(r.angle()).setVisible(false));
      return bit;
    });
    await this.trace(polyline([[BX - 120, BY - 90], [BX - 70, BY + 90], [BX - 20, BY - 90], [BX + 30, BY + 90], [BX + 80, BY - 90], [BX + 120, BY + 60]]), {
      onProgress: (f) => {
        for (const b of bits) if ((b.x - (BX - 125)) / 250 <= f) b.setVisible(true);
      },
    });
    // Bake: round the oven, and it turns golden and melty.
    this.step('Bake!', SUSHI_LINES.bake);
    const glow = this.onBoard(this.add.circle(BX, BY, 175, 0xff7043, 0));
    this.board!.sendToBack(glow);
    this.board!.sendToBack(this.board!.list[1]); // keep the wood at the very back
    await this.trace(circle(BX, BY, 175, 1), {
      onProgress: (f) => {
        crust.setFillStyle(mix(0xf3d9a4, 0xe8a24a, f)).setStrokeStyle(8, mix(0xe0c08a, 0xc97a2b, f));
        glow.setFillStyle(0xff7043, 0.25 * Math.sin(f * Math.PI));
        for (const b of bits) b.setFillStyle(mix(0xffe082, 0xffc107, f)).setSize(14 + f * 6, 6 + f * 4);
        if (Math.random() < 0.08) this.puff(BX + Phaser.Math.Between(-120, 120), BY - 60);
      },
    });
    floatText(this, BX, BY - 200, 'Yum!', 44, '#ffffff');
    // Cut it into four slices.
    this.step('Cut!', SUSHI_LINES.cutPizza);
    const marks = this.onBoard(this.add.graphics());
    await this.trace(line(BX, BY - 175, BX, BY + 175), { tool: 'knife', toolOrigin: [0.5, 1] });
    chop();
    marks.lineStyle(5, 0xffffff, 0.8).lineBetween(BX, BY - 150, BX, BY + 150);
    await this.trace(line(BX - 175, BY, BX + 175, BY), { tool: 'knife', toolOrigin: [0.5, 1] });
    chop();
    this.clearBoard();
    return [-1, 1].flatMap((sx) => [-1, 1].map((sy) => {
      const piece = this.makePizzaSlice(BX + sx * 70, BY + sy * 70, Math.atan2(sy, sx)).setDepth(670).setScale(0);
      this.tweens.add({ targets: piece, scale: 1.6, duration: 300, ease: 'Back.easeOut' });
      return piece;
    }));
  }

  // ---------- fries & nuggets ----------

  private async makeFries(): Promise<Phaser.GameObjects.Container[]> {
    await this.chopIt('potato');
    // Shake the fryer basket: the fries go golden.
    this.step('Fry!', SUSHI_LINES.fry);
    const fryer = this.onBoard(this.add.graphics());
    fryer.fillStyle(0x90a4ae).fillRoundedRect(BX - 190, BY - 40, 380, 190, 30);
    fryer.fillStyle(0xffb74d).fillRoundedRect(BX - 170, BY - 20, 340, 150, 24);
    const fries = Array.from({ length: 14 }, (_, i) =>
      this.onBoard(this.add.rectangle(BX - 130 + i * 20, BY + 40 + (i % 3) * 12, 14, 90, 0xfff3c4).setAngle((i % 5) * 6 - 12)),
    );
    await this.trace(wave(BX - 170, BX + 170, BY - 90, 40, 3), {
      onProgress: (f) => {
        for (const fr of fries) fr.setFillStyle(mix(0xfff3c4, 0xffb300, f));
        if (Math.random() < 0.15) {
          pop();
          this.puff(BX + Phaser.Math.Between(-150, 150), BY - 30);
        }
      },
    });
    this.clearBoard();
    // Squish the chicken into nuggets.
    this.step('Nuggets!', SUSHI_LINES.nuggets);
    const chicken = this.onBoard(this.add.image(BX, BY, 'chicken').setScale(3));
    await this.trace(circle(BX, BY, 110, 1), {
      onProgress: (f) => {
        chicken.setScale(3 - f * 0.8, 3 + Math.sin(f * 12) * 0.15);
        chicken.setTint(mix(0xffffff, 0xffc46b, f));
      },
    });
    chicken.setVisible(false);
    [-90, 0, 90].forEach((dx, i) => {
      const n = this.onBoard(this.add.ellipse(BX + dx, BY + (i % 2) * 20, 70, 54, 0xe0a040).setStrokeStyle(4, 0xc27c1e)).setScale(0);
      this.tweens.add({ targets: n, scale: 1, duration: 250, delay: i * 90, ease: 'Back.easeOut' });
    });
    pop();
    await wait(this, 600);
    this.clearBoard();
    // Squiggle ketchup over the fries.
    this.step('Ketchup!', SUSHI_LINES.ketchup);
    const pile = this.onBoard(this.add.graphics());
    pile.fillStyle(0xe53935).fillRoundedRect(BX - 120, BY + 10, 240, 140, 20);
    pile.fillStyle(0xffffff).fillRect(BX - 120, BY + 40, 240, 14);
    for (let i = 0; i < 12; i++) pile.fillStyle(0xffb300).fillRect(BX - 110 + i * 19, BY - 70 + (i % 3) * 14, 14, 90);
    const ketchup = this.onBoard(this.add.graphics());
    const path = wave(BX - 140, BX + 140, BY - 50, 26, 3.5);
    await this.trace(path, {
      onProgress: (f) => {
        ketchup.clear().lineStyle(14, 0xc62828);
        ketchup.strokePoints(path.slice(0, Math.max(2, Math.floor(path.length * f))));
      },
    });
    this.clearBoard();
    const cone = this.makeFriesCone(BX - 90, BY).setDepth(670).setScale(0);
    const n1 = this.makeNugget(BX + 70, BY + 30).setDepth(670).setScale(0);
    const n2 = this.makeNugget(BX + 140, BY - 10).setDepth(670).setScale(0);
    this.tweens.add({ targets: [cone, n1, n2], scale: 1.6, duration: 300, ease: 'Back.easeOut' });
    return [cone, n1, n2];
  }

  // ---------- mac & cheese ----------

  private async makeMac(): Promise<Phaser.GameObjects.Container[]> {
    // Boil the pasta: stir the pot.
    this.step('Boil!', SUSHI_LINES.boil);
    const pot = this.onBoard(this.add.graphics());
    pot.fillStyle(0x546e7a).fillRoundedRect(BX - 215, BY - 22, 60, 44, 12).fillRoundedRect(BX + 155, BY - 22, 60, 44, 12);
    pot.fillStyle(0x90a4ae).fillCircle(BX, BY, 170);
    pot.fillStyle(0x607d8b).fillCircle(BX, BY, 150);
    const inside = this.onBoard(this.add.circle(BX, BY, 140, 0x81d4fa));
    const pasta = this.onBoard(this.add.graphics()).setAlpha(0);
    const r = new Phaser.Math.RandomDataGenerator(['mac']);
    for (let i = 0; i < 40; i++) {
      const a = r.angle() * (Math.PI / 180);
      const d = Math.sqrt(r.frac()) * 120;
      const x = BX + Math.cos(a) * d;
      const y = BY + Math.sin(a) * d;
      const start = r.frac() * TWO_PI;
      pasta.lineStyle(7, 0xffd54f).beginPath().arc(x, y, 8, start, start + Math.PI * 1.2).strokePath();
    }
    let bubbleAt = 0;
    await this.trace(circle(BX, BY, 85, 1.25), {
      tool: 'spoon',
      toolOrigin: [0.5, 0.8],
      onProgress: (f) => {
        inside.setFillStyle(mix(0x81d4fa, 0xfff8e1, f));
        pasta.setAlpha(f);
        if (f - bubbleAt > 0.1) {
          bubbleAt = f;
          pop();
          this.puff(BX + Phaser.Math.Between(-100, 100), BY + Phaser.Math.Between(-100, 100));
        }
      },
    });
    // Grate the cheese: up and down, and a pile of cheese grows.
    this.step('Grate!', SUSHI_LINES.grate);
    pot.setVisible(false);
    inside.setVisible(false);
    pasta.setVisible(false);
    const block = this.onBoard(this.add.image(BX, BY - 40, 'cheese').setScale(3.2));
    const shreds = Array.from({ length: 50 }, (_, i) =>
      this.onBoard(this.add.rectangle(BX + Phaser.Math.Between(-120, 120), BY + 150 - Phaser.Math.Between(0, 50), 12, 5, 0xffca28).setAngle(i * 37).setVisible(false)),
    );
    await this.trace(polyline([[BX - 90, BY - 130], [BX - 45, BY + 90], [BX, BY - 130], [BX + 45, BY + 90], [BX + 90, BY - 130]]), {
      onProgress: (f) => {
        block.setScale(3.2, 3.2 * (1 - f * 0.6));
        shreds.forEach((sh, i) => sh.setVisible(i / shreds.length <= f));
        if (Math.random() < 0.1) swish();
      },
    });
    block.setVisible(false);
    for (const sh of shreds) sh.setVisible(false);
    // Pour the milk in.
    this.step('Pour!', SUSHI_LINES.pour);
    pot.setVisible(true);
    inside.setVisible(true).setFillStyle(0xfff3c4);
    pasta.setVisible(true);
    const carton = this.onBoard(this.add.image(BX - 230, BY - 150, 'milk').setScale(2.2).setAngle(30));
    const stream = this.onBoard(this.add.graphics());
    await this.trace(line(BX - 200, BY - 120, BX, BY), {
      onProgress: (f) => {
        stream.clear().lineStyle(14, 0xffffff, 0.95).lineBetween(BX - 200, BY - 120, BX - 200 + 200 * f, BY - 120 + 120 * f);
        inside.setFillStyle(mix(0xfff3c4, 0xffffff, f * 0.6));
        carton.setAngle(30 + f * 60);
      },
    });
    stream.clear();
    carton.setVisible(false);
    // Stir it all up into cheesy mac.
    this.step('Stir!', SUSHI_LINES.stirMac);
    await this.trace(spiral(BX, BY, 30, 110, 1.8), {
      tool: 'spoon',
      toolOrigin: [0.5, 0.8],
      onProgress: (f) => inside.setFillStyle(mix(0xfff8e1, 0xffb300, f)),
    });
    floatText(this, BX, BY - 200, 'Cheesy!', 44, '#ffffff');
    await wait(this, 500);
    this.clearBoard();
    return [-90, 90].map((dx) => {
      const bowl = this.makeMacBowl(BX + dx, BY).setDepth(670).setScale(0);
      this.tweens.add({ targets: bowl, scale: 1.7, duration: 300, ease: 'Back.easeOut' });
      return bowl;
    });
  }

  // ---------- finished food for the plate ----------

  private makePizzaSlice(x: number, y: number, angle: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0xe8a24a).fillTriangle(0, 30, -28, -26, 28, -26);
    g.fillStyle(0xc97a2b).fillRoundedRect(-30, -32, 60, 10, 5);
    g.fillStyle(0xffc107).fillTriangle(0, 22, -21, -20, 21, -20);
    g.fillStyle(0xd84315).fillCircle(-6, -8, 5).fillCircle(8, -12, 4).fillCircle(1, 8, 4);
    return this.add.container(x, y, [g]).setRotation(angle + Math.PI / 2);
  }

  private makeFriesCone(x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    for (let i = 0; i < 6; i++) g.fillStyle(0xffb300).fillRect(-20 + i * 7, -34 + (i % 2) * 6, 6, 34);
    g.fillStyle(0xe53935).fillPoints([V2(-24, -8), V2(24, -8), V2(14, 30), V2(-14, 30)], true);
    g.fillStyle(0xffffff).fillRect(-20, 2, 40, 5);
    return this.add.container(x, y, [g]);
  }

  private makeNugget(x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0xe0a040).fillEllipse(0, 0, 34, 26);
    g.lineStyle(3, 0xc27c1e).strokeEllipse(0, 0, 34, 26);
    g.fillStyle(0xf5c26b).fillCircle(-6, -4, 3).fillCircle(6, 3, 2);
    return this.add.container(x, y, [g]);
  }

  private makeMacBowl(x: number, y: number): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0xffb300).fillEllipse(0, -4, 56, 22);
    g.lineStyle(4, 0xffd54f);
    for (const [px, py] of [[-14, -6], [2, -9], [14, -4], [-4, -1]]) g.beginPath().arc(px, py, 5, 0, Math.PI * 1.2).strokePath();
    g.fillStyle(0x42a5f5).beginPath().arc(0, -2, 30, 0, Math.PI).closePath().fillPath();
    g.fillStyle(0xffffff, 0.4).fillRect(-18, 6, 10, 4);
    return this.add.container(x, y, [g]);
  }

  /** All done! Show it off, one piece goes on the plate, then back to catching. */
  private async serve(pieces: Phaser.GameObjects.Container[], recipe: Recipe): Promise<void> {
    this.stepLabel.setVisible(false);
    yay();
    this.meals++;
    this.setScore(this.meals);
    sparkleBurst(this, BX, BY, 0xffeb3b);
    const label = this.add.text(BX, BY + 150, recipe.name, textStyle(56, '#ffffff', '#ff9a3c')).setOrigin(0.5).setDepth(700);
    this.tweens.add({ targets: label, scale: { from: 0.5, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    this.bubble.say(pick(SUSHI_LINES.great));
    this.tweens.add({ targets: this.cat, y: CAT_Y - 60, duration: 180, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    await wait(this, 1400);

    const [first, ...rest] = pieces;
    for (const p of rest) this.tweens.add({ targets: p, y: p.y - 60, alpha: 0, duration: 350, onComplete: () => p.destroy() });
    this.sendToPlate(first);
    const board = this.board!;
    this.board = undefined;
    this.tweens.add({ targets: [board, label], alpha: 0, duration: 300, onComplete: () => (board.destroy(), label.destroy()) });
    await wait(this, 500);

    // Back to catching
    this.newRecipe();
    this.tweens.add({ targets: this.card, alpha: 1, y: 90, duration: 300 });
    this.targetX = this.cat.x;
    this.phase = 'catch';
  }

  private puff(x: number, y: number): void {
    const p = this.add.image(x, y, 'puff').setDepth(665).setAlpha(0.8);
    this.tweens.add({ targets: p, y: y - 70, alpha: 0, scale: 2, duration: 700, onComplete: () => p.destroy() });
  }

  /** A sliced piece of sushi: nori ring, rice, and the recipe's fillings in the middle. */
  private makePiece(x: number, y: number, fillings: string[]): Phaser.GameObjects.Container {
    const g = this.add.graphics();
    g.fillStyle(0x1b5e20).fillCircle(0, 0, 30);
    g.fillStyle(0xffffff).fillCircle(0, 0, 24);
    const colors = fillings.map((k) => FILLING_COLORS[k] ?? COLORS.shrimp);
    if (colors.length === 1) g.fillStyle(colors[0]).fillCircle(0, 0, 11);
    else colors.forEach((c, i) => g.fillStyle(c).fillCircle(i === 0 ? -7 : 7, i === 0 ? -3 : 4, 8));
    g.fillStyle(0xeeeeee).fillCircle(-12, -14, 3).fillCircle(14, 12, 3);
    return this.add.container(x, y, [g]);
  }

  /** A slice of fish (or shrimp) for the top of nigiri. */
  private fishSlice(color: number): Phaser.GameObjects.Graphics {
    const g = this.add.graphics();
    g.fillStyle(color).fillEllipse(0, 0, 76, 30);
    g.lineStyle(3, 0xffffff, 0.6).lineBetween(-22, -10, -28, 10).lineBetween(-4, -12, -10, 12).lineBetween(14, -11, 8, 11);
    return g;
  }

  /** A nigiri: an oval of rice with a fish slice on top. */
  private makeNigiri(x: number, y: number, fish: string): Phaser.GameObjects.Container {
    const rice = this.add.graphics();
    rice.fillStyle(0xfffdf5).fillEllipse(0, 8, 62, 30);
    rice.lineStyle(2, 0xeeeeee).strokeEllipse(0, 8, 62, 30);
    const top = this.fishSlice(FILLING_COLORS[fish] ?? COLORS.shrimp).setScale(0.85).setPosition(0, -4);
    return this.add.container(x, y, [rice, top]);
  }

  // ---------- plate of finished meals ----------

  private buildPlate(): void {
    const g = this.add.graphics().setDepth(498);
    g.fillStyle(0xffffff, 0.95).fillEllipse(PLATE_X, PLATE_Y + 14, 240, 78);
    g.lineStyle(5, 0x90caf9).strokeEllipse(PLATE_X, PLATE_Y + 14, 222, 64);
  }

  /** Where the i-th piece sits: 4 in front, 4 tucked behind. */
  private plateSpot(i: number): { x: number; y: number; depth: number } {
    const row = Math.floor(i / 4);
    return { x: PLATE_X + ((i % 4) - 1.5) * 44 + row * 22, y: PLATE_Y + 18 - row * 26, depth: 500 - row };
  }

  private sendToPlate(piece: Phaser.GameObjects.Container): void {
    const spot = this.plateSpot(this.plate.length);
    this.plate.push(piece);
    this.tweens.add({
      targets: piece,
      x: spot.x,
      y: spot.y,
      scale: 0.62,
      duration: 500,
      ease: 'Cubic.easeInOut',
      onComplete: () => {
        piece.setDepth(spot.depth);
        pop();
        sparkleBurst(this, spot.x, spot.y, 0xfff1d0);
        if (this.plate.length >= PLATE_MAX) this.eatPlate();
      },
    });
  }

  /** Plate full — everyone eats! Pieces hop and vanish, and the plate is ready for more. */
  private eatPlate(): void {
    const pieces = this.plate;
    this.plate = [];
    yay();
    floatText(this, PLATE_X, PLATE_Y + 40, 'Yum yum!', 44, '#ffeb3b');
    pieces.forEach((p, i) =>
      this.tweens.add({ targets: p, y: p.y - 40, alpha: 0, scale: 0.9, duration: 300, delay: 300 + i * 70, onComplete: () => p.destroy() }),
    );
  }
}

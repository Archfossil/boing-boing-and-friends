import Phaser from 'phaser';
import { pop, bonk, skitter, yay } from '../audio/sfx';
import { COLORS } from '../game/characters';
import { playMusic } from '../audio/music';
import { W, H, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, gradientBackground, textStyle } from '../game/ui';

// Sushi-cat's kitchen. Ingredients tumble from the sky (real bouncy physics).
// Slide your finger to move Sushi-cat. Catch what the recipe card shows to
// make a roll. Wrong ingredients just bounce off her head — no penalty.
// Spiders drop down sometimes; touching one makes Sushi-cat dizzy for a moment.

interface Recipe {
  name: string;
  items: string[];
  weight: number; // higher = shows up more often (shrimp is the favorite!)
}

export const RECIPES: Recipe[] = [
  { name: 'Shrimp Roll!', items: ['rice', 'nori', 'shrimp'], weight: 4 },
  { name: 'Shrimp & Avocado!', items: ['rice', 'shrimp', 'avocado'], weight: 3 },
  { name: 'Super Shrimp!', items: ['shrimp', 'rice', 'shrimp'], weight: 3 },
  { name: 'Salmon Roll!', items: ['rice', 'nori', 'salmon'], weight: 1 },
  { name: 'Cucumber Roll!', items: ['rice', 'nori', 'cucumber'], weight: 1 },
  { name: 'Rainbow Roll!', items: ['rice', 'salmon', 'avocado'], weight: 1 },
];
const INGREDIENTS = ['rice', 'nori', 'shrimp', 'salmon', 'avocado', 'cucumber'];
const CAT_Y = H - 130;
const FLOOR_Y = H - 40;
const PLATE_X = 255; // plate of finished rolls, top-left next to the home button
const PLATE_Y = 92;
const PLATE_MAX = 8; // when the plate is full, the rolls get eaten ("Yum yum!") and it starts over
const MAKE_X = W / 2; // where the roll gets made
const MAKE_Y = H / 2 - 10;

// Colors of each filling as seen in a sliced roll.
const FILLING_COLORS: Record<string, number> = {
  shrimp: COLORS.shrimp,
  salmon: 0xff7043,
  avocado: 0xc5e1a5,
  cucumber: 0x66bb6a,
};

type Img = Phaser.Physics.Arcade.Image;
interface Slot {
  key: string;
  filled: boolean;
  icon: Phaser.GameObjects.Image;
}

export class SushiCatScene extends Phaser.Scene {
  private cat!: Img;
  private items!: Phaser.Physics.Arcade.Group;
  private spiders!: Phaser.Physics.Arcade.Group;
  private slots: Slot[] = [];
  private card!: Phaser.GameObjects.Container;
  private cardTitle!: Phaser.GameObjects.Text;
  private recipe!: Recipe;
  private targetX = W / 2;
  private dizzyUntil = 0;
  private rolls = 0;
  private making = false; // true while the roll-making animation plays
  private plate: Phaser.GameObjects.Container[] = [];
  private setScore!: (n: number) => void;

  constructor() {
    super({ key: 'SushiCat', physics: { arcade: { gravity: { x: 0, y: 600 } } } });
  }

  create(): void {
    this.slots = [];
    this.rolls = 0;
    this.dizzyUntil = 0;
    this.targetX = W / 2;
    this.making = false;
    this.plate = [];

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

    // Phaser passes (single object, group child) here, so the ingredient is the 2nd arg.
    this.physics.add.collider(floor, this.items, (_f, it) => this.landed(it as unknown as Img));
    this.physics.add.overlap(this.cat, this.items, (_c, it) => this.touchItem(it as unknown as Img));
    this.physics.add.overlap(this.cat, this.spiders, (_c, s) => this.touchSpider(s as unknown as Img));

    const move = (p: Phaser.Input.Pointer) => (this.targetX = p.x);
    this.input.on('pointerdown', move);
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && move(p));

    this.buildCard();
    this.buildPlate();
    this.newRecipe();

    this.time.addEvent({ delay: 1100, loop: true, callback: () => this.dropIngredient() });
    this.time.addEvent({ delay: 7000, loop: true, callback: () => this.dropSpider() });

    addHomeButton(this);
    addBlinking(this, this.cat);
    playMusic('sushi');
    // Idle "breathing" so she never looks frozen.
    this.tweens.add({ targets: this.cat, scaleY: 1.04, scaleX: 0.97, duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.setScore = addCounter(this, 'roll', 0.7);
    floatText(this, W / 2, H / 2, 'Slide to catch!', 52);
  }

  update(_t: number, delta: number): void {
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

  // ---------- recipe card ----------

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

  // ---------- falling things ----------

  private dropIngredient(): void {
    if (this.making) return; // the kitchen pauses while a roll is being made
    const needed = this.slots.filter((s) => !s.filled).map((s) => s.key);
    // Mostly drop things we need, so it never feels stuck.
    const key = needed.length && Math.random() < 0.65 ? Phaser.Utils.Array.GetRandom(needed) : Phaser.Utils.Array.GetRandom(INGREDIENTS);
    const it = this.items.create(Phaser.Math.Between(80, W - 80), -40, key) as Img;
    it.setBounce(0.55).setVelocity(Phaser.Math.Between(-80, 80), 0).setAngularVelocity(Phaser.Math.Between(-120, 120));
    it.setCollideWorldBounds(true);
    it.setMaxVelocity(400, 380); // slow enough for little hands
  }

  private dropSpider(): void {
    if (this.making) return;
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
    if (!it.active || it.getData('done') || it.body!.velocity.y < 0) return;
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
        if (this.slots.every((s) => s.filled)) this.rollIt();
      },
    });
  }

  // ---------- making the roll ----------

  /** The recipe card is full: make the roll step by step, then put a slice on the plate. */
  private rollIt(): void {
    this.making = true;
    this.rolls++;
    this.setScore(this.rolls);
    const recipe = this.recipe;
    const fillings = recipe.items.filter((k) => k !== 'rice' && k !== 'nori');
    const x = MAKE_X;
    const y = MAKE_Y;
    const temp: Phaser.GameObjects.Components.Visible[] = []; // cleaned up at the end
    const at = (ms: number, fn: () => void) => this.time.delayedCall(ms, fn);

    // Sushi-cat hops for joy.
    this.tweens.add({ targets: this.cat, y: CAT_Y - 50, duration: 180, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });

    // 1. Mat + nori sheet
    const mat = this.add.image(x, y, 'mat').setDepth(600).setScale(0);
    this.tweens.add({ targets: mat, scale: 1, duration: 250, ease: 'Back.easeOut' });
    const nori = this.add.rectangle(x, y, 220, 120, 0x1b5e20).setDepth(601).setAlpha(0);
    this.tweens.add({ targets: nori, alpha: 1, duration: 150, delay: 150 });

    // 2. Rice spreads across the nori, left to right
    const rice = this.add.rectangle(x - 104, y, 208, 104, 0xffffff).setOrigin(0, 0.5).setDepth(602).setScale(0, 1);
    at(300, () => this.tweens.add({ targets: rice, scaleX: 1, duration: 320, ease: 'Sine.easeOut' }));

    // 3. Fillings drop onto the middle
    const icons = fillings.map((k, i) => {
      const icon = this.add.image(x + (i - (fillings.length - 1) / 2) * 60, y - 140, k).setDepth(603).setAlpha(0);
      at(680 + i * 130, () => {
        icon.setAlpha(1);
        this.tweens.add({ targets: icon, y, duration: 260, ease: 'Bounce.easeOut' });
        pop();
      });
      return icon;
    });
    const sheet = [nori, rice, ...icons];

    // 4. Roll it up into a log
    const logG = this.add.graphics();
    logG.fillStyle(0x1b5e20).fillRoundedRect(-115, -32, 230, 64, 30);
    logG.fillStyle(0x2e7d32).fillRoundedRect(-105, -26, 210, 12, 6);
    const log = this.add.container(x, y, [logG]).setDepth(604).setScale(1, 0);
    at(1150, () => {
      this.tweens.add({ targets: sheet, scaleY: 0.1, duration: 320, ease: 'Quad.easeIn' });
      this.tweens.add({ targets: log, scaleY: 1, duration: 260, delay: 200, ease: 'Back.easeOut' });
    });

    // 5. Slice into 4 pieces that hop apart
    const pieces: Phaser.GameObjects.Container[] = [];
    const label = this.add.text(x, y + 120, recipe.name, textStyle(56, '#ffffff', '#ff9a3c')).setOrigin(0.5).setDepth(606).setVisible(false);
    temp.push(mat, label, log, ...sheet);
    at(1650, () => {
      for (const o of sheet) o.setVisible(false);
      log.setVisible(false);
      for (let i = 0; i < 4; i++) {
        const piece = this.makePiece(x + (i - 1.5) * 58, y, fillings).setDepth(605).setScale(0.2);
        pieces.push(piece);
        this.tweens.add({ targets: piece, x: x + (i - 1.5) * 80, scale: 1, duration: 300, delay: i * 90, ease: 'Back.easeOut' });
        at(i * 90, pop);
      }
      yay();
      sparkleBurst(this, x, y, 0xffeb3b);
      label.setVisible(true);
      this.tweens.add({ targets: label, scale: { from: 0.5, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    });

    // 6. One slice goes on the plate, the rest sparkle away; then a new recipe
    at(2700, () => {
      const [first, ...rest] = pieces;
      for (const p of rest) this.tweens.add({ targets: p, y: p.y - 60, alpha: 0, scale: 0.5, duration: 350, onComplete: () => p.destroy() });
      this.sendToPlate(first);
      this.tweens.add({ targets: temp, alpha: 0, duration: 300, onComplete: () => temp.forEach((o) => (o as unknown as Phaser.GameObjects.GameObject).destroy()) });
    });
    at(3050, () => {
      this.making = false;
      this.newRecipe();
    });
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

  // ---------- plate of finished rolls ----------

  private buildPlate(): void {
    const g = this.add.graphics().setDepth(498);
    g.fillStyle(0xffffff, 0.95).fillEllipse(PLATE_X, PLATE_Y + 14, 240, 78);
    g.lineStyle(5, 0x90caf9).strokeEllipse(PLATE_X, PLATE_Y + 14, 222, 64);
  }

  /** Where the i-th slice sits: 4 in front, 4 tucked behind. */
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

  /** Plate full — everyone eats! Slices hop and vanish, and the plate is ready for more. */
  private eatPlate(): void {
    const pieces = this.plate;
    this.plate = [];
    yay();
    floatText(this, PLATE_X, PLATE_Y + 40, 'Yum yum!', 44, '#ffeb3b');
    pieces.forEach((p, i) =>
      this.tweens.add({ targets: p, y: p.y - 40, alpha: 0, scale: 0.9, duration: 300, delay: 300 + i * 70, onComplete: () => p.destroy() }),
    );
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
}

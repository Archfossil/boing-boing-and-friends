import Phaser from 'phaser';
import { pop, bonk, skitter, yay } from '../audio/sfx';
import { W, H, addHomeButton, addCounter, floatText, sparkleBurst, gradientBackground, textStyle } from '../game/ui';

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
  private setScore!: (n: number) => void;

  constructor() {
    super({ key: 'SushiCat', physics: { arcade: { gravity: { x: 0, y: 600 } } } });
  }

  create(): void {
    this.slots = [];
    this.rolls = 0;
    this.dizzyUntil = 0;
    this.targetX = W / 2;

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
    this.newRecipe();

    this.time.addEvent({ delay: 1100, loop: true, callback: () => this.dropIngredient() });
    this.time.addEvent({ delay: 7000, loop: true, callback: () => this.dropSpider() });

    addHomeButton(this);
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
    const needed = this.slots.filter((s) => !s.filled).map((s) => s.key);
    // Mostly drop things we need, so it never feels stuck.
    const key = needed.length && Math.random() < 0.65 ? Phaser.Utils.Array.GetRandom(needed) : Phaser.Utils.Array.GetRandom(INGREDIENTS);
    const it = this.items.create(Phaser.Math.Between(80, W - 80), -40, key) as Img;
    it.setBounce(0.55).setVelocity(Phaser.Math.Between(-80, 80), 0).setAngularVelocity(Phaser.Math.Between(-120, 120));
    it.setCollideWorldBounds(true);
    it.setMaxVelocity(400, 380); // slow enough for little hands
  }

  private dropSpider(): void {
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

  private rollIt(): void {
    this.rolls++;
    this.setScore(this.rolls);
    yay();
    const roll = this.add.image(W / 2, H / 2, 'roll').setScale(0).setDepth(600);
    const label = this.add.text(W / 2, H / 2 + 110, this.recipe.name, textStyle(56, '#ffffff', '#ff9a3c')).setOrigin(0.5).setDepth(600);
    this.tweens.add({ targets: roll, scale: 3, angle: 360, duration: 600, ease: 'Back.easeOut' });
    sparkleBurst(this, W / 2, H / 2, 0xffeb3b);
    this.time.delayedCall(1400, () => {
      this.tweens.add({ targets: [roll, label], alpha: 0, duration: 300, onComplete: () => (roll.destroy(), label.destroy()) });
      this.newRecipe();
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
}

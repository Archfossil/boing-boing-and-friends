import Phaser from 'phaser';
import { ding, hiss, bonk, swish, yay, pop } from '../audio/sfx';
import { W, H, addHomeButton, addCounter, floatText, sparkleBurst, gradientBackground } from '../game/ui';

// Underwater swimming. Dumpling stays on the left; the sea scrolls past.
// Hold anywhere = swim up, let go = gently sink (buoyancy). Swim through rings!
// Shrimp are bonus snacks. Green sea-snakes are the baddies (they hiss).

const SURFACE_Y = 70;
const FLOOR_Y = H - 70;
const SCROLL_SPEED = 230;
const SWIM_ACCEL = -1900;
const RING_EVERY_MS = 1700;

type Img = Phaser.Physics.Arcade.Image;

export class DumplingScene extends Phaser.Scene {
  private dumpling!: Img;
  private rings!: Phaser.Physics.Arcade.Group;
  private shrimp!: Phaser.Physics.Arcade.Group;
  private snakes!: Phaser.Physics.Arcade.Group;
  private seaweed: Phaser.GameObjects.Image[] = [];
  private setScore!: (n: number) => void;
  private score = 0;
  private hurtUntil = 0;
  private holding = false;

  constructor() {
    // Low gravity here: water is floaty.
    super({ key: 'Dumpling', physics: { arcade: { gravity: { x: 0, y: 500 } } } });
  }

  create(): void {
    this.score = 0;
    this.hurtUntil = 0;
    this.holding = false;
    this.seaweed = [];

    gradientBackground(this, 0x4fc3f7, 0x01579b);
    // Light rays + sandy floor
    const deco = this.add.graphics().setDepth(-40);
    deco.fillStyle(0xffffff, 0.06);
    for (let i = 0; i < 5; i++) deco.fillTriangle(150 + i * 260, 0, 250 + i * 260, 0, 60 + i * 260, H);
    deco.fillStyle(0xffe0b2).fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    for (let i = 0; i < 6; i++) {
      this.seaweed.push(this.add.image(100 + i * 240, FLOOR_Y + 10, 'seaweed').setOrigin(0.5, 1).setDepth(-30));
    }
    this.add.particles(0, 0, 'bubble', {
      x: { min: 0, max: W },
      y: H,
      speedY: { min: -60, max: -120 },
      speedX: { min: -10, max: 10 },
      lifespan: 9000,
      frequency: 300,
      scale: { min: 0.6, max: 1.4 },
    }).setDepth(-20);

    this.rings = this.physics.add.group({ allowGravity: false });
    this.shrimp = this.physics.add.group({ allowGravity: false });
    this.snakes = this.physics.add.group({ allowGravity: false, immovable: true });

    this.dumpling = this.physics.add.image(280, H / 2, 'dumpling').setDepth(10);
    this.dumpling.body!.setSize(110, 44).setOffset(16, 20);
    this.dumpling.setMaxVelocity(400, 380);
    this.dumpling.setDragY(200);

    this.physics.add.overlap(this.dumpling, this.shrimp, (_d, s) => this.eatShrimp(s as unknown as Img));
    this.physics.add.overlap(this.dumpling, this.snakes, () => this.bump());

    this.input.on('pointerdown', () => {
      this.holding = true;
      swish();
    });
    this.input.on('pointerup', () => (this.holding = false));
    this.input.keyboard?.on('keydown-SPACE', () => (this.holding = true));
    this.input.keyboard?.on('keyup-SPACE', () => (this.holding = false));

    this.time.addEvent({ delay: RING_EVERY_MS, loop: true, callback: () => this.spawnWave() });
    this.spawnWave();

    addHomeButton(this);
    this.setScore = addCounter(this, 'ring', 0.5);
    floatText(this, W / 2, H / 2, 'Hold to swim up!', 52);
  }

  update(_time: number, delta: number): void {
    const body = this.dumpling.body as Phaser.Physics.Arcade.Body;
    body.setAccelerationY(this.holding ? SWIM_ACCEL : 0);

    // Keep Dumpling in the water.
    if (this.dumpling.y < SURFACE_Y) {
      this.dumpling.y = SURFACE_Y;
      body.setVelocityY(Math.max(0, body.velocity.y));
    }
    if (this.dumpling.y > FLOOR_Y - 30) {
      this.dumpling.y = FLOOR_Y - 30;
      body.setVelocityY(Math.min(0, body.velocity.y));
    }
    // Tilt nose up/down with movement.
    this.dumpling.setAngle(Phaser.Math.Clamp(body.velocity.y / 12, -25, 25));

    const dx = (SCROLL_SPEED * delta) / 1000;
    for (const w of this.seaweed) {
      w.x -= dx * 0.6;
      if (w.x < -40) w.x += W + 160;
    }

    for (const r of [...this.rings.getChildren()] as Img[]) {
      const passed = r.getData('passed') as boolean;
      if (!passed && r.x < this.dumpling.x) {
        r.setData('passed', true);
        if (Math.abs(r.y - this.dumpling.y) < 55) this.ringThrough(r);
      }
      if (r.x < -100) r.destroy();
    }
    for (const g of [this.shrimp, this.snakes]) {
      for (const o of [...g.getChildren()] as Img[]) if (o.x < -150) o.destroy();
    }
  }

  private spawnWave(): void {
    const y = Phaser.Math.Between(SURFACE_Y + 70, FLOOR_Y - 90);
    const ring = this.rings.create(W + 80, y, 'ring') as Img;
    ring.setVelocityX(-SCROLL_SPEED).setData('passed', false).setDepth(5);
    this.tweens.add({ targets: ring, scaleX: 0.55, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const roll = Math.random();
    if (roll < 0.35) {
      // Shrimp snack between rings
      const s = this.shrimp.create(W + 300, Phaser.Math.Between(SURFACE_Y + 60, FLOOR_Y - 80), 'shrimp') as Img;
      s.setVelocityX(-SCROLL_SPEED);
      this.tweens.add({ targets: s, y: s.y - 30, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (roll < 0.55) {
      // A sea-snake well away from the ring so there's always a clear path.
      const sy = y < H / 2 ? FLOOR_Y - 60 : SURFACE_Y + 60;
      const snake = this.snakes.create(W + 420, sy, 'snake') as Img;
      snake.setVelocityX(-SCROLL_SPEED - 40);
      snake.body!.setSize(96, 32);
      this.tweens.add({ targets: snake, y: sy + (sy < H / 2 ? 50 : -50), duration: 900, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      this.time.delayedCall(700, () => hiss());
    }
  }

  private ringThrough(r: Img): void {
    ding();
    sparkleBurst(this, r.x, r.y, 0xffeb3b);
    this.tweens.add({ targets: r, scale: 1.6, alpha: 0, duration: 300 });
    this.score++;
    this.setScore(this.score);
    if (this.score % 10 === 0) {
      yay();
      floatText(this, this.dumpling.x + 120, this.dumpling.y - 60, 'Splash-tastic!', 44, '#ffeb3b');
    }
  }

  private eatShrimp(s: Img): void {
    if (!s.active) return;
    pop();
    sparkleBurst(this, s.x, s.y, 0xff8a65);
    floatText(this, s.x, s.y - 30, 'Yum, shrimp!', 34, '#ffccbc');
    s.destroy();
  }

  private bump(): void {
    const now = this.time.now;
    if (now < this.hurtUntil) return;
    this.hurtUntil = now + 1500;
    bonk();
    hiss();
    this.dumpling.setVelocityY(this.dumpling.y < H / 2 ? 300 : -300);
    this.tweens.add({ targets: this.dumpling, alpha: 0.3, duration: 120, yoyo: true, repeat: 5, onComplete: () => this.dumpling.setAlpha(1) });
  }
}

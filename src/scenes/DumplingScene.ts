import Phaser from 'phaser';
import { ding, hiss, bonk, swish, splash, yay, pop } from '../audio/sfx';
import { pick } from '../game/characters';
import { playMusic } from '../audio/music';
import { W, H, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, gradientBackground } from '../game/ui';

// Underwater swimming. Dumpling stays on the left; the sea scrolls past.
// Hold anywhere = swim up, let go = gently sink (buoyancy). Swim through rings!
// Swim up fast enough and she leaps out of the water and does a flip.
// Shrimp are bonus snacks. Green sea-snakes are the baddies (they hiss).

const SURFACE_Y = 150; // water line; sky above
const FLOOR_Y = H - 70;
const SCROLL_SPEED = 230;
const SWIM_ACCEL = -1900;
const RING_EVERY_MS = 1700;
const SWIM_MAX_SPEED = 380; // up/down speed limit underwater
const LEAP_MIN_SPEED = 250; // rising faster than this at the surface = leap out
const LEAP_VELOCITY = 500; // how hard she pops out of the water
const AIR_GRAVITY = 900; // extra pull while in the air (on top of the scene's 500)
const LEAP_LINES = ['Splash!', 'Wheee!', 'Flip!', 'Ta-da!'];

type Img = Phaser.Physics.Arcade.Image;

export class DumplingScene extends Phaser.Scene {
  private dumpling!: Img;
  private rings!: Phaser.Physics.Arcade.Group;
  private shrimp!: Phaser.Physics.Arcade.Group;
  private snakes!: Phaser.Physics.Arcade.Group;
  private seaweed: Phaser.GameObjects.Image[] = [];
  private waves!: Phaser.GameObjects.TileSprite;
  private trail!: Phaser.GameObjects.Particles.ParticleEmitter;
  private splashes!: Phaser.GameObjects.Particles.ParticleEmitter;
  private setScore!: (n: number) => void;
  private score = 0;
  private hurtUntil = 0;
  private holding = false;
  private airborne = false;
  private leapCooldownUntil = 0;
  private flip?: Phaser.Tweens.Tween;

  constructor() {
    // Low gravity here: water is floaty.
    super({ key: 'Dumpling', physics: { arcade: { gravity: { x: 0, y: 500 } } } });
  }

  create(): void {
    this.score = 0;
    this.hurtUntil = 0;
    this.holding = false;
    this.airborne = false;
    this.leapCooldownUntil = 0;
    this.flip = undefined;
    this.seaweed = [];

    gradientBackground(this, 0x4fc3f7, 0x01579b);
    // Sky above the water line
    const sky = this.add.graphics().setDepth(-90);
    sky.fillGradientStyle(0xb3e5fc, 0xb3e5fc, 0xfff8e1, 0xfff8e1, 1).fillRect(0, 0, W, SURFACE_Y);
    sky.fillStyle(0xffffff, 0.9).fillEllipse(900, 60, 140, 40).fillEllipse(940, 48, 90, 44).fillEllipse(300, 90, 120, 34);
    this.waves = this.add.tileSprite(0, SURFACE_Y - 14, W, 28, 'waves').setOrigin(0).setDepth(12);

    // Light rays + sandy floor
    const deco = this.add.graphics().setDepth(-40);
    deco.fillStyle(0xffffff, 0.06);
    for (let i = 0; i < 5; i++) deco.fillTriangle(150 + i * 260, SURFACE_Y, 250 + i * 260, SURFACE_Y, 60 + i * 260, H);
    deco.fillStyle(0xffe0b2).fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
    for (let i = 0; i < 6; i++) {
      this.seaweed.push(this.add.image(100 + i * 240, FLOOR_Y + 10, 'seaweed').setOrigin(0.5, 1).setDepth(-30));
    }
    this.add.particles(0, 0, 'bubble', {
      x: { min: 0, max: W },
      y: H,
      speedY: { min: -60, max: -120 },
      speedX: { min: -10, max: 10 },
      lifespan: { min: 3500, max: 4500 }, // pop before reaching the surface
      frequency: 300,
      scale: { min: 0.6, max: 1.4 },
    }).setDepth(-20);

    this.rings = this.physics.add.group({ allowGravity: false });
    this.shrimp = this.physics.add.group({ allowGravity: false });
    this.snakes = this.physics.add.group({ allowGravity: false, immovable: true });

    this.dumpling = this.physics.add.image(280, H / 2 + 40, 'dumpling').setDepth(10);
    this.dumpling.body!.setSize(110, 44).setOffset(16, 20);
    this.dumpling.setMaxVelocity(400, 700);
    this.dumpling.setDragY(200);

    // Bubble trail from her tail: a steady stream, more while swimming.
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
    addBlinking(this, this.dumpling);
    playMusic('dumpling');
    this.setScore = addCounter(this, 'ring', 0.5);
    floatText(this, W / 2, H / 2, 'Hold to swim up!', 52);
  }

  update(time: number, delta: number): void {
    const body = this.dumpling.body as Phaser.Physics.Arcade.Body;

    if (this.airborne) {
      body.setAccelerationY(AIR_GRAVITY);
      if (this.dumpling.y > SURFACE_Y && body.velocity.y > 0) this.splashDown();
    } else {
      body.setAccelerationY(this.holding ? SWIM_ACCEL : 0);
      body.velocity.y = Phaser.Math.Clamp(body.velocity.y, -SWIM_MAX_SPEED, SWIM_MAX_SPEED);
      // At the surface: leap out if she's coming up fast, otherwise just float there.
      if (this.dumpling.y < SURFACE_Y) {
        if (body.velocity.y < -LEAP_MIN_SPEED && time > this.leapCooldownUntil) {
          this.leap();
        } else {
          this.dumpling.y = SURFACE_Y;
          body.setVelocityY(Math.max(0, body.velocity.y));
        }
      }
      if (this.dumpling.y > FLOOR_Y - 30) {
        this.dumpling.y = FLOOR_Y - 30;
        body.setVelocityY(Math.min(0, body.velocity.y));
      }
      // Tilt nose up/down with movement.
      this.dumpling.setAngle(Phaser.Math.Clamp(body.velocity.y / 12, -25, 25));
    }
    this.trail.frequency = this.airborne ? -1 : this.holding ? 60 : 220;

    const dx = (SCROLL_SPEED * delta) / 1000;
    this.waves.tilePositionX += dx;
    for (const w of this.seaweed) {
      w.x -= dx * 0.6;
      if (w.x < -40) w.x += W + 160;
    }

    for (const r of [...this.rings.getChildren()] as Img[]) {
      const front = r.getData('front') as Phaser.GameObjects.Image;
      front.setPosition(r.x, r.y).setScale(r.scaleX, r.scaleY).setAlpha(r.alpha);
      const passed = r.getData('passed') as boolean;
      if (!passed && r.x < this.dumpling.x) {
        r.setData('passed', true);
        if (Math.abs(r.y - this.dumpling.y) < 55) this.ringThrough(r);
      }
      if (r.x < -100) r.destroy(); // its front half goes with it
    }
    for (const g of [this.shrimp, this.snakes]) {
      for (const o of [...g.getChildren()] as Img[]) if (o.x < -150) o.destroy();
    }
  }

  // ---------- leaping out of the water ----------

  private leap(): void {
    this.airborne = true;
    this.dumpling.setVelocityY(-LEAP_VELOCITY);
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
    this.dumpling.setVelocityY(160);
    splash();
    this.splashes.explode(18, this.dumpling.x + 20, SURFACE_Y);
    sparkleBurst(this, this.dumpling.x, SURFACE_Y, 0xe1f5fe);
  }

  // ---------- rings, snacks, baddies ----------

  private spawnWave(): void {
    const y = Phaser.Math.Between(SURFACE_Y + 70, FLOOR_Y - 90);
    const ring = this.rings.create(W + 80, y, 'ringBack') as Img;
    const front = this.add.image(ring.x, y, 'ringFront').setDepth(11); // in front of Dumpling (10)
    ring.setVelocityX(-SCROLL_SPEED).setData('passed', false).setData('front', front).setDepth(5);
    ring.once(Phaser.GameObjects.Events.DESTROY, () => front.destroy());
    this.tweens.add({ targets: ring, scaleX: 0.55, duration: 600, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    const roll = Math.random();
    if (roll < 0.35) {
      // Shrimp snack between rings
      const s = this.shrimp.create(W + 300, Phaser.Math.Between(SURFACE_Y + 60, FLOOR_Y - 80), 'shrimp') as Img;
      s.setVelocityX(-SCROLL_SPEED);
      this.tweens.add({ targets: s, y: s.y - 30, duration: 800, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (roll < 0.55) {
      // A sea-snake well away from the ring so there's always a clear path.
      const sy = y < (SURFACE_Y + FLOOR_Y) / 2 ? FLOOR_Y - 60 : SURFACE_Y + 60;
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
    this.tweens.killTweensOf(r);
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

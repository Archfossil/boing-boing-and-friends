import Phaser from 'phaser';
import { boing, bigBoing, ding, hiss, skitter, bonk, yay } from '../audio/sfx';
import { KITTY_LINES, pick } from '../game/characters';
import { playMusic } from '../audio/music';
import { W, H, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, SpeechBubble, gradientBackground } from '../game/ui';

// Endless, gentle platformer. Boing-Boing runs on her own; one tap = jump,
// a second tap in the air = double jump. There is no "game over": falling or
// bumping a baddie just costs a moment, and Kitty Cat helps out.

const RUN_SPEED = 240;
const JUMP_VELOCITY = -760;
const GROUND_Y = H - 48; // top surface of the ground
const MAX_GAP = 140; // always clearable with a single jump
const SHOO_CHANCE = 0.35; // how often Kitty Cat chases a baddie away for you
const MUSHROOM_CHANCE = 0.3; // how often a wide-enough chunk gets a springy mushroom
const MUSHROOM_VELOCITY = -1150; // launch speed off a mushroom (normal jump is -760)
const GRAVITY = 1400; // must match main.ts — used to place hearts along the mushroom arc
const LAND_DUST_SPEED = 300; // falling faster than this when landing = dust puff + squash

type Img = Phaser.Physics.Arcade.Image;
interface BaddieData {
  kind: 'snake' | 'spider';
  warned: boolean;
}

export class BoingBoingScene extends Phaser.Scene {
  private player!: Img; // invisible physics body
  private playerArt!: Phaser.GameObjects.Image; // what you see (free to squash & stretch)
  private kitty!: Phaser.GameObjects.Image;
  private bubble!: SpeechBubble;
  private platforms!: Phaser.Physics.Arcade.StaticGroup;
  private hearts!: Phaser.Physics.Arcade.Group;
  private baddies!: Phaser.Physics.Arcade.Group;
  private threads!: Phaser.GameObjects.Graphics;
  private hills!: Phaser.GameObjects.TileSprite;
  private clouds!: Phaser.GameObjects.TileSprite;
  private bushes!: Phaser.GameObjects.TileSprite;
  private mushrooms!: Phaser.Physics.Arcade.Group;
  private dust!: Phaser.GameObjects.Particles.ParticleEmitter;
  private setScore!: (n: number) => void;
  private wasOnGround = false;
  private prevVy = 0;
  private squash = 0; // 1 = fully squashed on landing, decays to 0
  private mushroomCooldownUntil = 0;
  private saidMushroom = false;
  private kittyHop = { y: 0 }; // extra hop height for Kitty's celebrations
  private kittyFollowY = 0;
  private grounds: { x: number; w: number }[] = [];
  private nextX = 0;
  private chunks = 0;
  private jumpsLeft = 2;
  private stunnedUntil = 0;
  private hurtUntil = 0;
  private score = 0;

  constructor() {
    super('BoingBoing');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.grounds = [];
    this.nextX = 0;
    this.chunks = 0;
    this.jumpsLeft = 2;
    this.stunnedUntil = 0;
    this.hurtUntil = 0;
    this.score = 0;
    this.wasOnGround = false;
    this.prevVy = 0;
    this.squash = 0;
    this.mushroomCooldownUntil = 0;
    this.saidMushroom = false;
    this.kittyHop = { y: 0 };

    // Parallax: far clouds drift slowly, hills in the middle, bushes up close.
    gradientBackground(this, 0x9be7ff, 0xfff1f8);
    this.clouds = this.add.tileSprite(0, 30, W, 160, 'clouds').setOrigin(0).setScrollFactor(0).setDepth(-60);
    this.hills = this.add.tileSprite(0, H - 300, W, 256, 'hills').setOrigin(0).setScrollFactor(0).setDepth(-50).setScale(1, 1.1);
    this.bushes = this.add.tileSprite(0, GROUND_Y - 78, W, 80, 'bushes').setOrigin(0).setScrollFactor(0).setDepth(-40);

    this.platforms = this.physics.add.staticGroup();
    this.hearts = this.physics.add.group({ allowGravity: false });
    this.baddies = this.physics.add.group({ allowGravity: false, immovable: true });
    this.mushrooms = this.physics.add.group({ allowGravity: false, immovable: true });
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
    this.threads = this.add.graphics().setDepth(4);

    this.addGround(-400, 1600); // a long, safe start
    this.fillAhead(W * 2);

    // A box body is much steadier on flat ground than a circle; the art can squash freely.
    this.player = this.physics.add.image(220, GROUND_Y - 120, 'boing').setVisible(false);
    this.player.body!.setSize(60, 64).setOffset(18, 26);
    this.playerArt = this.add.image(this.player.x, this.player.y, 'boing').setDepth(10);

    this.kitty = this.add.image(90, GROUND_Y - 70, 'kitty').setDepth(9);
    this.kittyFollowY = this.kitty.y;
    this.bubble = new SpeechBubble(this);

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.overlap(this.player, this.hearts, (_p, h) => this.collectHeart(h as unknown as Img));
    this.physics.add.overlap(this.player, this.baddies, (_p, b) => this.bumpBaddie(b as unknown as Img));
    this.physics.add.overlap(this.player, this.mushrooms, (_p, m) => this.bounceOnMushroom(m as unknown as Img));

    const cam = this.cameras.main;
    cam.setBounds(-1000, 0, 1e7, H);
    cam.startFollow(this.player, true, 0.15, 0, -320, 0);

    this.input.on('pointerdown', () => this.jump());
    this.input.keyboard?.on('keydown-SPACE', () => this.jump());
    this.input.keyboard?.on('keydown-UP', () => this.jump());

    addHomeButton(this);
    addBlinking(this, this.playerArt);
    addBlinking(this, this.kitty);
    playMusic('boing');
    this.setScore = addCounter(this, 'heart');
    this.time.delayedCall(600, () => this.bubble.say('Tap to jump, Boing-Boing!', 2500));
  }

  update(time: number, delta: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const onGround = body.blocked.down;
    if (onGround) this.jumpsLeft = 2;
    if (onGround && !this.wasOnGround && this.prevVy > LAND_DUST_SPEED) this.land();
    this.wasOnGround = onGround;
    this.prevVy = body.velocity.y;
    if (time > this.stunnedUntil) this.player.setVelocityX(RUN_SPEED);

    // Squash & stretch for bounciness: stretch with speed, squash flat on landing.
    this.squash *= Math.pow(0.82, delta / 16.67);
    const stretch = Phaser.Math.Clamp(1 + body.velocity.y / -4000, 0.85, 1.15) - 0.3 * this.squash;
    this.playerArt
      .setPosition(this.player.x, this.player.y + 48 * (1 - stretch)) // keep her feet on the ground while squashed
      .setScale(2 - stretch, stretch)
      .setAlpha(this.player.alpha);

    // Kitty Cat hops along behind and a little above.
    const hop = Math.abs(Math.sin(time / 150));
    const kx = this.player.x - 130;
    const ky = Math.min(this.player.y, GROUND_Y - 40) - 30 - hop * 16;
    this.kitty.x = Phaser.Math.Linear(this.kitty.x, kx, 0.08);
    this.kittyFollowY = Phaser.Math.Linear(this.kittyFollowY, ky, 0.15);
    this.kitty.y = this.kittyFollowY + this.kittyHop.y; // + celebration hop
    this.kitty.setScale(1 + (1 - hop) * 0.08, 1 - (1 - hop) * 0.08);
    this.bubble.setPosition(this.kitty.x + 40, this.kitty.y - 80);

    const cam = this.cameras.main;
    this.clouds.tilePositionX = cam.scrollX * 0.1 + time * 0.01;
    this.hills.tilePositionX = cam.scrollX * 0.3;
    this.bushes.tilePositionX = cam.scrollX * 0.6;

    if (this.player.y > H + 100) this.rescue();

    this.watchForBaddies();
    this.fillAhead(cam.scrollX + W * 2);
    this.cleanupBehind(cam.scrollX - 600);
    this.drawThreads();
  }

  private jump(): void {
    if (this.jumpsLeft <= 0) return;
    this.jumpsLeft--;
    this.player.setVelocityY(JUMP_VELOCITY * (this.jumpsLeft === 0 ? 0.85 : 1));
    boing();
  }

  /** Touched down after a jump: little dust cloud and a squishy squash. */
  private land(): void {
    this.squash = Phaser.Math.Clamp(this.prevVy / 1000, 0.4, 1);
    this.dust.explode(8, this.player.x, this.player.y + 30);
  }

  /** Any touch on a mushroom = big boing. No timing needed. */
  private bounceOnMushroom(m: Img): void {
    const now = this.time.now;
    if (now < this.mushroomCooldownUntil) return;
    this.mushroomCooldownUntil = now + 400;
    this.player.setVelocityY(MUSHROOM_VELOCITY);
    this.jumpsLeft = 1;
    this.squash = 0.8;
    bigBoing();
    sparkleBurst(this, m.x, m.y - 30, 0xff5a5f);
    this.tweens.add({ targets: m, scaleY: { from: 0.55, to: 1 }, scaleX: { from: 1.25, to: 1 }, duration: 450, ease: 'Elastic.easeOut' });
    if (!this.saidMushroom || Math.random() < 0.4) this.bubble.say(pick(KITTY_LINES.mushroom));
    this.saidMushroom = true;
  }

  /** Every few hearts: Boing-Boing spins, Kitty jumps for joy. */
  private celebrate(): void {
    this.tweens.add({ targets: this.playerArt, angle: { from: 0, to: 360 }, duration: 600, ease: 'Cubic.easeOut' });
    this.tweens.add({ targets: this.kittyHop, y: -90, duration: 260, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.kitty, angle: { from: 0, to: -360 }, duration: 520, delay: 520, ease: 'Cubic.easeOut' });
    sparkleBurst(this, this.kitty.x, this.kitty.y, 0xa8d8ff);
  }

  // ---------- level generation ----------

  private addGround(x: number, w: number): void {
    const ts = this.add.tileSprite(x, GROUND_Y, w, H - GROUND_Y, 'grass').setOrigin(0);
    this.platforms.add(ts);
    (ts.body as Phaser.Physics.Arcade.StaticBody).updateFromGameObject();
    this.grounds.push({ x, w });
    this.nextX = x + w;
  }

  private addLedge(x: number, y: number, w: number): void {
    const ts = this.add.tileSprite(x, y, w, 32, 'grass').setOrigin(0);
    this.platforms.add(ts);
    const b = ts.body as Phaser.Physics.Arcade.StaticBody;
    b.updateFromGameObject();
    // One-way: you can jump up through ledges and land on top.
    b.checkCollision.down = false;
    b.checkCollision.left = false;
    b.checkCollision.right = false;
  }

  private fillAhead(untilX: number): void {
    while (this.nextX < untilX) this.spawnChunk();
  }

  private spawnChunk(): void {
    this.chunks++;
    const gap = this.chunks < 3 || Math.random() < 0.3 ? 0 : Phaser.Math.Between(60, MAX_GAP);
    const x = this.nextX + gap;
    const w = Phaser.Math.Between(520, 900);
    this.addGround(x, w);

    // A little arc of hearts.
    const hx = x + Phaser.Math.Between(60, 200);
    for (let i = 0; i < 4; i++) this.addHeart(hx + i * 60, GROUND_Y - 70 - Math.sin((i / 3) * Math.PI) * 90);

    // Some wide chunks get a springy mushroom instead of a ledge or baddie, so
    // nothing blocks the flight. The landing spot (~420px further on) must still
    // be on this chunk, so no gap catches her.
    if (this.chunks > 1 && w * 0.7 > 440 && Math.random() < MUSHROOM_CHANCE) {
      this.addMushroom(x + w * 0.3);
      return;
    }

    // Sometimes a ledge with bonus hearts on top.
    if (Math.random() < 0.45) {
      const lx = x + Phaser.Math.Between(260, w - 260);
      const ly = GROUND_Y - Phaser.Math.Between(150, 190);
      this.addLedge(lx, ly, 200);
      for (let i = 0; i < 3; i++) this.addHeart(lx + 40 + i * 60, ly - 40);
    }

    // A baddie on most chunks after the first few.
    if (this.chunks > 2 && Math.random() < 0.65) {
      const bx = x + w * Phaser.Math.FloatBetween(0.55, 0.8);
      if (Math.random() < 0.55) this.addSnake(bx);
      else this.addSpider(bx);
    }
  }

  private addHeart(x: number, y: number): void {
    const h = this.hearts.create(x, y, 'heart') as Img;
    this.tweens.add({ targets: h, scale: { from: 0.9, to: 1.1 }, duration: 500, yoyo: true, repeat: -1 });
  }

  private addMushroom(x: number): void {
    const m = this.mushrooms.create(x, GROUND_Y - 38, 'mushroom') as Img;
    m.body!.setSize(96, 50).setOffset(8, 6);
    // Bonus hearts laid out along the path she'll fly, so she grabs them automatically.
    // She launches as soon as the bodies touch: half her body (30) + half the mushroom's (48) early.
    const launchX = x - 78;
    const startY = GROUND_Y - 42;
    for (let i = 1; i <= 6; i++) {
      const t = (i * 65) / RUN_SPEED;
      this.addHeart(launchX + i * 65, startY + MUSHROOM_VELOCITY * t + 0.5 * GRAVITY * t * t);
    }
  }

  private addSnake(x: number): void {
    const s = this.baddies.create(x, GROUND_Y - 26, 'snake') as Img;
    s.setData('info', { kind: 'snake', warned: false } satisfies BaddieData);
    s.body!.setSize(100, 36);
    this.tweens.add({
      targets: s,
      x: x - 90,
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
      onYoyo: () => s.setFlipX(true),
      onRepeat: () => s.setFlipX(false),
    });
  }

  private addSpider(x: number): void {
    const s = this.baddies.create(x, 140, 'spider') as Img;
    s.setData('info', { kind: 'spider', warned: false } satisfies BaddieData);
    s.body!.setCircle(22, 18, 12);
    this.tweens.add({ targets: s, y: GROUND_Y - 90, duration: 1400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut', hold: 300, repeatDelay: 500 });
  }

  private cleanupBehind(x: number): void {
    for (const group of [this.platforms, this.hearts, this.baddies, this.mushrooms]) {
      for (const child of [...group.getChildren()] as unknown as Phaser.GameObjects.TileSprite[]) {
        // Ledges/ground use origin 0 (x = left edge); everything else is < 1000px wide.
        if (child.x + 1000 < x) child.destroy();
      }
    }
    this.grounds = this.grounds.filter((g) => g.x + g.w > x);
  }

  private drawThreads(): void {
    this.threads.clear().lineStyle(2, 0x555555, 0.7);
    for (const b of this.baddies.getChildren() as Img[]) {
      const info = b.getData('info') as BaddieData;
      if (info.kind === 'spider' && b.active && b.alpha > 0.5) this.threads.lineBetween(b.x, 0, b.x, b.y - 20);
    }
  }

  // ---------- Kitty Cat & baddies ----------

  private watchForBaddies(): void {
    for (const b of this.baddies.getChildren() as Img[]) {
      const info = b.getData('info') as BaddieData;
      const dist = b.x - this.player.x;
      if (info.warned || dist > 560 || dist < 0) continue;
      info.warned = true;
      if (info.kind === 'snake') hiss();
      else skitter();

      if (Math.random() < SHOO_CHANCE) {
        this.bubble.say(pick(KITTY_LINES.shoo));
        this.shoo(b);
      } else {
        this.bubble.say(pick(info.kind === 'snake' ? KITTY_LINES.snakeAhead : KITTY_LINES.spiderAhead));
      }
    }
  }

  private shoo(b: Img): void {
    (b.body as Phaser.Physics.Arcade.Body).enable = false;
    this.tweens.killTweensOf(b);
    this.tweens.add({ targets: b, x: b.x + 300, y: -100, angle: 360, alpha: 0, duration: 900, delay: 350, ease: 'Cubic.easeIn' });
  }

  private bumpBaddie(b: Img): void {
    const now = this.time.now;
    if (now < this.hurtUntil) return;
    this.hurtUntil = now + 1500;
    this.stunnedUntil = now + 450;
    this.player.setVelocity(-220, -480);
    bonk();
    const info = b.getData('info') as BaddieData;
    if (info.kind === 'snake') hiss();
    else skitter();
    this.bubble.say(pick(KITTY_LINES.oops));
    this.tweens.add({ targets: this.player, alpha: 0.3, duration: 120, yoyo: true, repeat: 5, onComplete: () => this.player.setAlpha(1) });
  }

  private rescue(): void {
    // Kitty Cat "catches" Boing-Boing and pops her onto the next bit of ground.
    const seg = this.grounds.find((g) => g.x + g.w > this.player.x + 40) ?? this.grounds[this.grounds.length - 1];
    const x = Math.max(seg.x + 60, this.player.x);
    this.player.setPosition(x, GROUND_Y - 260).setVelocity(0, 0);
    this.kitty.setPosition(x - 60, GROUND_Y - 280);
    this.kittyFollowY = this.kitty.y;
    this.hurtUntil = this.time.now + 1500;
    this.bubble.say(pick(KITTY_LINES.oops));
    sparkleBurst(this, x, GROUND_Y - 260, 0xa8d8ff);
    boing();
  }

  private collectHeart(h: Img): void {
    if (!h.active) return;
    sparkleBurst(this, h.x, h.y, 0xff8fc8);
    h.destroy();
    ding();
    this.score++;
    this.setScore(this.score);
    if (this.score % 15 === 0) {
      yay();
      this.celebrate();
      this.bubble.say(pick(Math.random() < 0.5 ? KITTY_LINES.cheer : KITTY_LINES.milestone));
      floatText(this, this.player.x, this.player.y - 80, `${this.score}!`, 56, '#ffeb3b');
    }
  }
}

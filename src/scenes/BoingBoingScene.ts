import Phaser from 'phaser';
import { boing, ding, hiss, skitter, bonk, yay } from '../audio/sfx';
import { KITTY_LINES, pick } from '../game/characters';
import { W, H, addHomeButton, addCounter, floatText, sparkleBurst, SpeechBubble, gradientBackground } from '../game/ui';

// Endless, gentle platformer. Boing-Boing runs on her own; one tap = jump,
// a second tap in the air = double jump. There is no "game over": falling or
// bumping a baddie just costs a moment, and Kitty Cat helps out.

const RUN_SPEED = 240;
const JUMP_VELOCITY = -760;
const GROUND_Y = H - 48; // top surface of the ground
const MAX_GAP = 140; // always clearable with a single jump
const SHOO_CHANCE = 0.35; // how often Kitty Cat chases a baddie away for you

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
  private setScore!: (n: number) => void;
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

    gradientBackground(this, 0x9be7ff, 0xfff1f8);
    this.hills = this.add.tileSprite(0, H - 300, W, 256, 'hills').setOrigin(0).setScrollFactor(0).setDepth(-50).setScale(1, 1.1);

    this.platforms = this.physics.add.staticGroup();
    this.hearts = this.physics.add.group({ allowGravity: false });
    this.baddies = this.physics.add.group({ allowGravity: false, immovable: true });
    this.threads = this.add.graphics().setDepth(4);

    this.addGround(-400, 1600); // a long, safe start
    this.fillAhead(W * 2);

    // A box body is much steadier on flat ground than a circle; the art can squash freely.
    this.player = this.physics.add.image(220, GROUND_Y - 120, 'boing').setVisible(false);
    this.player.body!.setSize(60, 64).setOffset(18, 26);
    this.playerArt = this.add.image(this.player.x, this.player.y, 'boing').setDepth(10);

    this.kitty = this.add.image(90, GROUND_Y - 70, 'kitty').setDepth(9);
    this.bubble = new SpeechBubble(this);

    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.overlap(this.player, this.hearts, (_p, h) => this.collectHeart(h as unknown as Img));
    this.physics.add.overlap(this.player, this.baddies, (_p, b) => this.bumpBaddie(b as unknown as Img));

    const cam = this.cameras.main;
    cam.setBounds(-1000, 0, 1e7, H);
    cam.startFollow(this.player, true, 0.15, 0, -320, 0);

    this.input.on('pointerdown', () => this.jump());
    this.input.keyboard?.on('keydown-SPACE', () => this.jump());
    this.input.keyboard?.on('keydown-UP', () => this.jump());

    addHomeButton(this);
    this.setScore = addCounter(this, 'heart');
    this.time.delayedCall(600, () => this.bubble.say('Tap to jump, Boing-Boing!', 2500));
  }

  update(time: number): void {
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    if (body.blocked.down) this.jumpsLeft = 2;
    if (time > this.stunnedUntil) this.player.setVelocityX(RUN_SPEED);

    // Squash & stretch for bounciness.
    const stretch = Phaser.Math.Clamp(1 + body.velocity.y / -4000, 0.85, 1.15);
    this.playerArt.setPosition(this.player.x, this.player.y).setScale(2 - stretch, stretch).setAlpha(this.player.alpha);

    // Kitty Cat trots along behind and a little above.
    const kx = this.player.x - 130;
    const ky = Math.min(this.player.y, GROUND_Y - 40) - 30 + Math.sin(time / 180) * 6;
    this.kitty.x = Phaser.Math.Linear(this.kitty.x, kx, 0.08);
    this.kitty.y = Phaser.Math.Linear(this.kitty.y, ky, 0.08);
    this.bubble.setPosition(this.kitty.x + 40, this.kitty.y - 80);

    const cam = this.cameras.main;
    this.hills.tilePositionX = cam.scrollX * 0.3;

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
    for (const group of [this.platforms, this.hearts, this.baddies]) {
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
      this.bubble.say(pick(KITTY_LINES.cheer));
      floatText(this, this.player.x, this.player.y - 80, `${this.score}!`, 56, '#ffeb3b');
    }
  }
}

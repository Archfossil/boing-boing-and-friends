import Phaser from 'phaser';
import { note, yay, bonk } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { COLORS, TACO_LINES, pick } from '../game/characters';
import { W, addHomeButton, addCounter, addBlinking, floatText, sparkleBurst, SpeechBubble, gradientBackground, textStyle } from '../game/ui';

// Taco's Dance Floor: a gentle "copy the dance" memory game.
// Taco (red scarf) strikes some poses — each with its own colour and note, and its button
// lights up. Then it's her turn: tap the picture buttons in the same order so Peso
// (blue neckerchief) copies him. Each round adds one more pose, up to MAX_STEPS.
// Wrong pose? Peso wobbles, Taco shows the right one again, and she just tries again.
// Getting a whole dance right = a little dance party.

// ---------- tunables ----------
const START_STEPS = 1; // poses in the first dance
const MAX_STEPS = 4; // the dance never gets longer than this
const SHOW_HOLD_MS = 900; // how long Taco holds each pose
const SHOW_GAP_MS = 350; // pause between Taco's poses
const LIGHT_BUTTONS_WHILE_SHOWING = true; // light up the matching button as Taco dances (easier)
const HINT_IDLE_MS = 6000; // no tap for this long → the right button gently pulses

interface Pose { l: number; r: number; tilt: number; squat: number }
// Flipper angles: 0 = hanging down; left flipper +90 = straight out, +180 = straight up
// (the right flipper uses negative angles). Each move has its own colour and note.
const MOVES: (Pose & { color: number; midi: number })[] = [
  { l: 168, r: -168, tilt: 0, squat: 0, color: 0xff8fc8, midi: 60 }, // Hooray! (both up)
  { l: 95, r: -95, tilt: 0, squat: 0, color: 0xfdd835, midi: 64 }, // Wings (both out)
  { l: 25, r: -150, tilt: -10, squat: 0, color: 0x42a5f5, midi: 67 }, // Disco (one up)
  { l: 55, r: -55, tilt: 0, squat: 1, color: 0x66bb6a, midi: 72 }, // Squat
];
const REST: Pose = { l: 14, r: -14, tilt: 0, squat: 0 };

const wait = (scene: Phaser.Scene, ms: number) => new Promise<void>((res) => scene.time.delayedCall(ms, res));

/** A penguin built from parts so its flippers can move. Feet are at the container's origin. */
class Penguin {
  readonly c: Phaser.GameObjects.Container;
  readonly body: Phaser.GameObjects.Image;
  private fl: Phaser.GameObjects.Image;
  private fr: Phaser.GameObjects.Image;
  private tweens: Phaser.Tweens.Tween[] = [];

  constructor(private scene: Phaser.Scene, x: number, y: number, neck: 'scarf' | 'kerchief', color: number, private size: number) {
    this.body = scene.add.image(0, 0, 'pengBody').setOrigin(0.5, 1);
    this.fl = scene.add.image(-51, -79, 'pengFlipper').setOrigin(0.5, 0.08);
    this.fr = scene.add.image(51, -79, 'pengFlipper').setOrigin(0.5, 0.08);
    const neckwear = scene.add.image(0, 0, neck).setOrigin(0.5, 1).setTint(color);
    this.c = scene.add.container(x, y, [this.body, this.fl, this.fr, neckwear]).setScale(size);
    this.pose(REST, 0);
  }

  pose(p: Pose, ms = 220): void {
    for (const t of this.tweens) t.stop();
    const s = this.size;
    const to = { fl: p.l, fr: p.r, angle: p.tilt, sx: s * (1 + 0.1 * p.squat), sy: s * (1 - 0.18 * p.squat) };
    if (ms === 0) {
      this.fl.setAngle(to.fl);
      this.fr.setAngle(to.fr);
      this.c.setAngle(to.angle).setScale(to.sx, to.sy);
      return;
    }
    const ease = 'Back.easeOut';
    this.tweens = [
      this.scene.tweens.add({ targets: this.fl, angle: to.fl, duration: ms, ease }),
      this.scene.tweens.add({ targets: this.fr, angle: to.fr, duration: ms, ease }),
      this.scene.tweens.add({ targets: this.c, angle: to.angle, scaleX: to.sx, scaleY: to.sy, duration: ms, ease }),
    ];
  }

  hop(height = 30, ms = 160): void {
    this.scene.tweens.add({ targets: this.c, y: this.c.y - height, duration: ms, yoyo: true, ease: 'Quad.easeOut' });
  }

  wobble(): void {
    this.scene.tweens.add({ targets: this.c, x: this.c.x + 12, duration: 70, yoyo: true, repeat: 3, ease: 'Sine.easeInOut' });
  }
}

export class DanceScene extends Phaser.Scene {
  private taco!: Penguin;
  private peso!: Penguin;
  private bubble!: SpeechBubble;
  private buttons: { c: Phaser.GameObjects.Container; glow: Phaser.GameObjects.Rectangle }[] = [];
  private tiles: Phaser.GameObjects.Rectangle[] = [];
  private dots: Phaser.GameObjects.Arc[] = [];
  private setScore!: (n: number) => void;
  private seq: number[] = [];
  private step = 0;
  private phase: 'show' | 'copy' | 'party' = 'show';
  private score = 0;
  private lastTapAt = 0;
  private restTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super('Dance');
  }

  create(): void {
    // Scenes are reused on restart, so reset all state here.
    this.buttons = [];
    this.tiles = [];
    this.dots = [];
    this.seq = [];
    this.step = 0;
    this.phase = 'show';
    this.score = 0;
    this.lastTapAt = 0;
    this.restTimer = undefined;

    this.buildStage();
    this.taco = new Penguin(this, 330, 505, 'scarf', COLORS.tacoScarf, 1.45);
    this.peso = new Penguin(this, 950, 505, 'kerchief', COLORS.pesoKerchief, 1.45);
    addBlinking(this, this.taco.body);
    addBlinking(this, this.peso.body);
    // Names on the dance floor, just in front of their feet (for grown-ups reading along).
    this.add.text(330, 527, 'Taco', textStyle(24, '#ffffff', '#4a148c')).setOrigin(0.5).setDepth(5);
    this.add.text(950, 527, 'Peso', textStyle(24, '#ffffff', '#4a148c')).setOrigin(0.5).setDepth(5);
    this.bubble = new SpeechBubble(this);
    this.bubble.setPosition(330, 200);
    this.buildButtons();

    addHomeButton(this);
    this.setScore = addCounter(this, 'songStar', 0.42);
    playMusic('dance');

    for (let i = 0; i < START_STEPS; i++) this.seq.push(Phaser.Math.Between(0, MOVES.length - 1));
    this.time.delayedCall(600, () => void this.showDance());
  }

  update(time: number): void {
    // Stuck? The button for the next move gently pulses.
    if (this.phase === 'copy' && time - this.lastTapAt > HINT_IDLE_MS) {
      this.lastTapAt = time;
      const b = this.buttons[this.seq[this.step]].c;
      this.tweens.add({ targets: b, scale: { from: 1, to: 1.12 }, duration: 280, yoyo: true, repeat: 1, ease: 'Sine.easeInOut' });
    }
  }

  // ---------- the stage ----------

  private buildStage(): void {
    gradientBackground(this, 0x7e57c2, 0xf8bbd0);
    const g = this.add.graphics();
    // Spotlights on the two dancers
    g.fillStyle(0xffffff, 0.12).fillTriangle(330, -10, 200, 505, 460, 505).fillTriangle(950, -10, 820, 505, 1080, 505);
    // Disco ball
    g.lineStyle(3, 0xd1c4e9).lineBetween(640, 0, 640, 50);
    g.fillStyle(0xe0e0e0).fillCircle(640, 90, 42);
    g.fillStyle(0xffffff, 0.8);
    for (let i = 0; i < 14; i++) g.fillRect(640 - 30 + (i % 5) * 13, 62 + Math.floor(i / 5) * 18, 9, 9);
    for (let i = 0; i < 6; i++) {
      const sp = this.add.image(640 + Phaser.Math.Between(-300, 300), Phaser.Math.Between(150, 420), 'sparkle').setAlpha(0.6);
      this.tweens.add({ targets: sp, alpha: 0.1, angle: 90, duration: Phaser.Math.Between(700, 1400), yoyo: true, repeat: -1 });
    }
    // Light-up dance floor
    const n = 10;
    for (let i = 0; i < n; i++) {
      const t = this.add.rectangle((W / n) * (i + 0.5), 525, W / n - 6, 44, i % 2 ? 0x9575cd : 0xb39ddb).setStrokeStyle(2, 0xede7f6, 0.6);
      this.tiles.push(t);
    }
  }

  /** Four big picture buttons, each showing a little penguin doing that move. */
  private buildButtons(): void {
    MOVES.forEach((m, i) => {
      const x = 640 + (i - 1.5) * 255;
      const bg = this.add.graphics();
      bg.fillStyle(0x000000, 0.18).fillRoundedRect(-108, -72, 216, 156, 28);
      bg.fillStyle(m.color).fillRoundedRect(-108, -80, 216, 156, 28);
      bg.lineStyle(6, 0xffffff).strokeRoundedRect(-108, -80, 216, 156, 28);
      const mini = new Penguin(this, 0, 64, 'kerchief', COLORS.pesoKerchief, 0.62); // Peso shows each move
      mini.pose(m, 0);
      const glow = this.add.rectangle(0, -2, 216, 156, 0xffffff, 0).setStrokeStyle(8, 0xffffff, 0);
      const c = this.add.container(x, 625, [bg, mini.c, glow]).setSize(216, 156);
      c.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.tapMove(i));
      this.buttons.push({ c, glow });
    });
  }

  private lightButton(i: number): void {
    const { c, glow } = this.buttons[i];
    this.tweens.add({ targets: glow, fillAlpha: { from: 0.55, to: 0 }, duration: 600 });
    this.tweens.add({ targets: c, scale: { from: 1.12, to: 1 }, duration: 300, ease: 'Back.easeOut' });
  }

  private flashFloor(color: number): void {
    for (const t of Phaser.Utils.Array.Shuffle([...this.tiles]).slice(0, 4)) {
      const base = t.fillColor;
      t.setFillStyle(color);
      this.time.delayedCall(350, () => t.setFillStyle(base));
    }
  }

  /** One dot per move in this dance; they fill in as she copies them. */
  private buildDots(): void {
    for (const d of this.dots) d.destroy();
    const n = this.seq.length;
    this.dots = this.seq.map((_, i) => this.add.circle(640 + (i - (n - 1) / 2) * 44, 175, 13, 0xffffff, 0.25).setStrokeStyle(3, 0xffffff));
  }

  // ---------- Taco dances, then it's her turn ----------

  private async showDance(): Promise<void> {
    this.phase = 'show';
    this.buildDots();
    this.peso.pose(REST);
    this.bubble.say(pick(TACO_LINES.watch), 1500);
    await wait(this, 900);
    for (const i of this.seq) await this.tacoDoes(i);
    this.phase = 'copy';
    this.step = 0;
    this.lastTapAt = this.time.now;
    this.bubble.say(pick(TACO_LINES.yourTurn), 2000);
    for (const b of this.buttons) this.tweens.add({ targets: b.c, scale: { from: 1.08, to: 1 }, duration: 300, ease: 'Back.easeOut' });
  }

  private async tacoDoes(i: number): Promise<void> {
    const m = MOVES[i];
    this.taco.pose(m);
    this.taco.hop(18);
    note(m.midi, 0.6);
    this.flashFloor(m.color);
    if (LIGHT_BUTTONS_WHILE_SHOWING) this.lightButton(i);
    await wait(this, SHOW_HOLD_MS);
    this.taco.pose(REST);
    await wait(this, SHOW_GAP_MS);
  }

  private async tapMove(i: number): Promise<void> {
    if (this.phase !== 'copy') return;
    this.lastTapAt = this.time.now;
    const m = MOVES[i];
    this.lightButton(i);
    this.peso.pose(m);
    this.peso.hop(14);
    note(m.midi, 0.6);
    this.flashFloor(m.color);
    this.restTimer?.remove();

    if (i !== this.seq[this.step]) {
      // Not quite: Peso wobbles, Taco shows the right move again, then she tries again.
      this.phase = 'show';
      bonk();
      this.peso.wobble();
      this.bubble.say(pick(TACO_LINES.wrong), 1600);
      await wait(this, 600);
      this.peso.pose(REST);
      await this.tacoDoes(this.seq[this.step]);
      this.phase = 'copy';
      this.lastTapAt = this.time.now;
      return;
    }

    const dot = this.dots[this.step];
    dot.setFillStyle(m.color, 1);
    this.tweens.add({ targets: dot, scale: { from: 1.6, to: 1 }, duration: 300, ease: 'Back.easeOut' });
    sparkleBurst(this, this.peso.c.x, this.peso.c.y - 150, m.color);
    this.step++;
    if (this.step === this.seq.length) return this.party();
    this.restTimer = this.time.delayedCall(700, () => this.peso.pose(REST));
  }

  /** The whole dance copied: both penguins dance together, then the next (longer) dance. */
  private async party(): Promise<void> {
    this.phase = 'party';
    this.score++;
    this.setScore(this.score);
    yay();
    this.bubble.say(pick(TACO_LINES.party), 2000);
    floatText(this, 640, 300, this.seq.length > 1 ? `${this.seq.length} moves!` : 'Yay!', 56, '#fff176');
    for (let beat = 0; beat < 8; beat++) {
      const m = MOVES[beat % 2 ? this.seq[beat % this.seq.length] : Phaser.Math.Between(0, MOVES.length - 1)];
      this.taco.pose(m, 160);
      this.peso.pose(m, 160);
      this.taco.hop(26);
      this.peso.hop(26);
      this.flashFloor(m.color);
      if (beat % 2 === 0) sparkleBurst(this, Phaser.Math.Between(200, 1080), Phaser.Math.Between(150, 400), m.color);
      await wait(this, 300);
    }
    this.taco.pose(REST);
    this.peso.pose(REST);
    await wait(this, 700);
    // Next dance: one move longer (up to MAX_STEPS), or a fresh one at the longest length.
    if (this.seq.length < MAX_STEPS) this.seq.push(Phaser.Math.Between(0, MOVES.length - 1));
    else this.seq = this.seq.map(() => Phaser.Math.Between(0, MOVES.length - 1));
    void this.showDance();
  }
}

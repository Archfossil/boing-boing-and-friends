import Phaser from 'phaser';
import { ding, note, yay, pop } from '../audio/sfx';
import { LETTERS, letterWidth } from '../game/letters';
import { W, H, sparkleBurst, floatText, textStyle, addBlinking } from '../game/ui';

// "Trace the word" — shown between levels of Boing-Boing and Dumpling.
// The word appears in big letters. She traces each letter stroke with her finger,
// following a glowing star along a dotted line; traced strokes turn into bright paint.
// No voice, no timer, nothing to get wrong: wandering off the line just pauses.
// When the word is done, the game she came from starts its next level.
//
// Launch it on top of a paused game scene:
//   this.scene.launch('Trace', { word: 'CAT', hero: 'boing', returnTo: 'BoingBoing', top, bottom });
//   this.scene.pause();

// ---------- tunables ----------
const TOLERANCE = 75; // how far (px) a finger can be from the line and still count
const LOOKAHEAD = 150; // how far ahead along the line a finger can "catch up"
const HINT_IDLE_MS = 5000; // no progress this long → a ghost star shows the way
const LETTER_COLORS = [0xff5a5f, 0xffb300, 0x43a047, 0x1e88e5, 0x8e24aa];

export interface TraceData {
  word: string;
  hero: string; // texture key of the friend cheering her on
  returnTo: string; // scene to restart when she's done
  top: number; // background colours
  bottom: number;
}

type Pt = Phaser.Math.Vector2;

/** A thick line with rounded ends and joins, like a marker pen. */
function fatLine(g: Phaser.GameObjects.Graphics, pts: Pt[], width: number, color: number): void {
  if (pts.length < 2) return;
  g.lineStyle(width, color).strokePoints(pts);
  g.fillStyle(color);
  for (let i = 0; i < pts.length; i += 2) g.fillCircle(pts[i].x, pts[i].y, width / 2);
  g.fillCircle(pts[pts.length - 1].x, pts[pts.length - 1].y, width / 2);
}
interface Line { pts: Pt[]; s: number[]; total: number; letter: number; lastOfLetter: boolean }

export class TraceScene extends Phaser.Scene {
  private lines: Line[] = [];
  private cur = 0; // which stroke she's on
  private t = 0; // how far along it she's traced
  private armed = false; // each stroke needs its own finger press
  private lastProgressAt = 0;
  private lastHintAt = 0;
  private done = false;
  private ink!: Phaser.GameObjects.Graphics; // finished strokes
  private live!: Phaser.GameObjects.Graphics; // the stroke being traced + its dots
  private star!: Phaser.GameObjects.Image;
  private hero!: Phaser.GameObjects.Image;
  private k = 1; // letter scale
  private returnTo = '';

  constructor() {
    super('Trace');
  }

  create(data: TraceData): void {
    // Scenes are reused, so reset all state here.
    this.lines = [];
    this.cur = 0;
    this.t = 0;
    this.armed = false;
    this.lastProgressAt = this.time.now;
    this.lastHintAt = 0;
    this.done = false;
    this.returnTo = data.returnTo;
    this.scene.bringToTop();

    // Background panel in the level's colours
    const bg = this.add.graphics();
    bg.fillGradientStyle(data.top, data.top, data.bottom, data.bottom, 0.96).fillRect(0, 0, W, H);
    this.add.text(W / 2, 64, 'Trace the word!', textStyle(40)).setOrigin(0.5);

    // Lay the word out as big as fits.
    const word = data.word.toUpperCase();
    const GAP = 45;
    const widths = [...word].map((ch) => letterWidth(ch));
    const total = widths.reduce((a, b) => a + b, 0) + GAP * (word.length - 1);
    this.k = Math.min(2, 980 / total);
    const k = this.k;
    let x = W / 2 - (total * k) / 2;
    const y0 = 340 - 70 * k;
    // The letters' soft "ghost" shapes: drawn solid, then faded as one picture (no seams).
    const ghost = this.make.graphics({}, false);
    [...word].forEach((ch, li) => {
      const strokes = LETTERS[ch] ?? [];
      strokes.forEach((st, si) => {
        const pts = this.dense(st.map(([px, py]) => new Phaser.Math.Vector2(x + px * k, y0 + py * k)));
        // A soft, wide "ghost" of the letter so she can see its shape.
        fatLine(ghost, pts, 38 * k * 0.6, 0xffffff);
        const s = [0];
        for (let i = 1; i < pts.length; i++) s.push(s[i - 1] + Phaser.Math.Distance.BetweenPoints(pts[i - 1], pts[i]));
        this.lines.push({ pts, s, total: s[s.length - 1], letter: li, lastOfLetter: si === strokes.length - 1 });
      });
      x += (widths[li] + GAP) * k;
    });
    this.add.renderTexture(0, 0, W, H).setOrigin(0).setAlpha(0.3).draw(ghost);
    ghost.destroy();

    this.ink = this.add.graphics();
    this.live = this.add.graphics();
    this.star = this.add.image(0, 0, 'sparkle').setScale(2.6).setTint(0xffeb3b).setDepth(10);
    this.tweens.add({ targets: this.star, scale: 3.4, angle: 45, duration: 450, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    this.hero = this.add.image(120, H - 110, data.hero).setScale(1.1);
    if (this.hero.width > 140) this.hero.setScale(0.9);
    addBlinking(this, this.hero);
    this.tweens.add({ targets: this.hero, y: this.hero.y - 10, duration: 700, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

    // Home button (stops the paused game underneath too).
    this.add
      .image(56, 56, 'home')
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
        e.stopPropagation();
        this.scene.stop(this.returnTo);
        this.scene.start('Menu');
      });

    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.armed = true;
      this.follow(p.x, p.y);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => p.isDown && this.armed && this.follow(p.x, p.y));
    this.input.on('pointerup', () => (this.armed = false));

    this.drawLive();
  }

  update(time: number): void {
    if (this.done || time - this.lastProgressAt < HINT_IDLE_MS || time - this.lastHintAt < 2500) return;
    // Stuck: a ghost star zooms along the next bit of the stroke.
    this.lastHintAt = time;
    const line = this.lines[this.cur];
    const ghost = this.add.image(0, 0, 'sparkle').setScale(2.2).setDepth(9);
    const c = { d: this.t };
    const at = this.cur;
    this.tweens.add({
      targets: c,
      d: Math.min(line.total, this.t + 220),
      duration: 900,
      ease: 'Sine.easeInOut',
      onUpdate: () => {
        if (this.cur !== at) return;
        const p = this.pointAt(line, c.d);
        ghost.setPosition(p.x, p.y);
      },
      onComplete: () => ghost.destroy(),
    });
    this.tweens.add({ targets: ghost, alpha: { from: 1, to: 0.2 }, duration: 900 });
  }

  /** Points every ~4px along a stroke. */
  private dense(pts: Pt[]): Pt[] {
    const out: Pt[] = [pts[0]];
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1];
      const b = pts[i];
      const n = Math.max(1, Math.ceil(Phaser.Math.Distance.BetweenPoints(a, b) / 4));
      for (let j = 1; j <= n; j++) out.push(new Phaser.Math.Vector2(a.x + ((b.x - a.x) * j) / n, a.y + ((b.y - a.y) * j) / n));
    }
    return out;
  }

  private pointAt(line: Line, d: number): Pt {
    let i = 0;
    while (i < line.s.length - 1 && line.s[i] < d) i++;
    return line.pts[i];
  }

  private color(line: Line): number {
    return LETTER_COLORS[line.letter % LETTER_COLORS.length];
  }

  /** Draw the current stroke: dots ahead, bright paint behind, a start ring and an arrow. */
  private drawLive(): void {
    this.live.clear();
    if (this.done) return;
    const line = this.lines[this.cur];
    const k = this.k;
    // traced part
    const traced = line.pts.filter((_, i) => line.s[i] <= this.t);
    fatLine(this.live, traced, 26 * k * 0.6, this.color(line));
    // dots ahead
    let i = 0;
    for (let d = this.t + 20; d <= line.total; d += 24) {
      while (i < line.s.length - 1 && line.s[i] < d) i++;
      const p = line.pts[i];
      this.live.fillStyle(0xffffff, 0.95).fillCircle(p.x, p.y, 7);
      this.live.lineStyle(3, 0x5d4037, 0.6).strokeCircle(p.x, p.y, 7);
    }
    // a green ring where the stroke starts (until she begins)
    if (this.t === 0) this.live.lineStyle(6, 0x43a047).strokeCircle(line.pts[0].x, line.pts[0].y, 22);
    // arrowhead at the end
    const n = line.pts.length;
    const end = line.pts[n - 1];
    const before = line.pts[Math.max(0, n - 6)];
    const a = Math.atan2(end.y - before.y, end.x - before.x);
    this.live.fillStyle(0xffffff).fillTriangle(
      end.x + Math.cos(a) * 24, end.y + Math.sin(a) * 24,
      end.x + Math.cos(a + 2.3) * 18, end.y + Math.sin(a + 2.3) * 18,
      end.x + Math.cos(a - 2.3) * 18, end.y + Math.sin(a - 2.3) * 18,
    );
    const at = this.pointAt(line, this.t);
    this.star.setPosition(at.x, at.y);
  }

  /** Finger moved: move along to the closest spot on the line just ahead of her progress. */
  private follow(x: number, y: number): void {
    if (this.done) return;
    const line = this.lines[this.cur];
    let best = this.t;
    let bestD = TOLERANCE ** 2;
    let i = 0;
    while (i < line.s.length && line.s[i] < this.t) i++;
    for (; i < line.s.length && line.s[i] <= this.t + LOOKAHEAD; i++) {
      const p = line.pts[i];
      const d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < bestD) [best, bestD] = [line.s[i], d];
    }
    if (best <= this.t) return;
    this.t = best;
    this.lastProgressAt = this.time.now;
    if (this.t >= line.total - Math.max(20, line.total * 0.05)) this.finishStroke();
    else this.drawLive();
  }

  private finishStroke(): void {
    const line = this.lines[this.cur];
    fatLine(this.ink, line.pts, 26 * this.k * 0.6, this.color(line));
    this.armed = false; // lift and press again for the next stroke
    if (line.lastOfLetter) {
      // A whole letter: a little chime and sparkle, and the friend hops.
      note(64 + line.letter * 3, 0.4);
      const mid = line.pts[Math.floor(line.pts.length / 2)];
      sparkleBurst(this, mid.x, mid.y, this.color(line));
      this.tweens.add({ targets: this.hero, y: this.hero.y - 40, duration: 160, yoyo: true, ease: 'Quad.easeOut' });
    } else {
      ding();
    }
    this.cur++;
    this.t = 0;
    this.lastProgressAt = this.time.now;
    if (this.cur >= this.lines.length) this.wordDone();
    else this.drawLive();
  }

  private wordDone(): void {
    this.done = true;
    this.live.clear();
    this.star.setVisible(false);
    yay();
    floatText(this, W / 2, 560, 'Great writing!', 56, '#fff176');
    for (let i = 0; i < 8; i++) {
      this.time.delayedCall(i * 120, () => sparkleBurst(this, Phaser.Math.Between(200, 1080), Phaser.Math.Between(180, 480), LETTER_COLORS[i % LETTER_COLORS.length]));
    }
    this.tweens.add({ targets: this.ink, y: -14, duration: 180, yoyo: true, repeat: 2, ease: 'Quad.easeOut' });
    this.tweens.add({ targets: this.hero, angle: 360, duration: 700, ease: 'Cubic.easeOut' });
    // A big "next" arrow — or it carries on by itself after a moment.
    let gone = false;
    const go = () => {
      if (gone || !this.scene.isActive()) return;
      gone = true;
      pop();
      this.scene.start(this.returnTo); // restarts the paused game at its next level
    };
    this.time.delayedCall(900, () => {
      const next = this.add.container(W - 140, H - 110, [
        this.add.circle(0, 0, 70, 0xffffff, 0.95).setStrokeStyle(6, 0xff8fc8),
        this.add.triangle(8, 0, -22, -32, -22, 32, 34, 0, 0xff8fc8),
      ]).setSize(140, 140).setScale(0);
      this.tweens.add({ targets: next, scale: 1, duration: 350, ease: 'Back.easeOut' });
      this.tweens.add({ targets: next, scale: 1.1, duration: 500, delay: 400, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
      next.setInteractive({ useHandCursor: true }).on('pointerdown', go);
    });
    this.time.delayedCall(6000, go);
  }
}

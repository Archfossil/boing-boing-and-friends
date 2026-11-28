import Phaser from 'phaser';
import { isMuted, setMuted, unlockAudio, pop } from '../audio/sfx';

export const W = 1280;
export const H = 720;
export const FONT = '"Arial Rounded MT Bold", "Nunito", "Trebuchet MS", system-ui, sans-serif';

export function textStyle(size: number, color = '#ffffff', stroke = '#7a2d5a'): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: FONT, fontSize: `${size}px`, color, stroke, strokeThickness: Math.max(4, size / 6), align: 'center' };
}

/** Big, thumb-sized "go home" button, pinned to the screen. */
export function addHomeButton(scene: Phaser.Scene): void {
  scene.add
    .image(56, 56, 'home')
    .setScrollFactor(0)
    .setDepth(1000)
    .setInteractive({ useHandCursor: true })
    .on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
      e.stopPropagation();
      scene.scene.start('Menu');
    });
}

/** Big speaker button pinned to the top-right: tap to turn all sounds on/off. */
export function addMuteButton(scene: Phaser.Scene): void {
  const btn = scene.add
    .image(W - 56, 56, isMuted() ? 'soundOff' : 'soundOn')
    .setScrollFactor(0)
    .setDepth(1000)
    .setInteractive({ useHandCursor: true });
  btn.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, e: Phaser.Types.Input.EventData) => {
    e.stopPropagation();
    unlockAudio();
    setMuted(!isMuted());
    btn.setTexture(isMuted() ? 'soundOff' : 'soundOn');
    if (!isMuted()) pop();
    scene.tweens.add({ targets: btn, scale: { from: 0.8, to: 1 }, duration: 200, ease: 'Back.easeOut' });
  });
}

/**
 * Make a character blink every few seconds by swapping to its "<key>Blink" frame.
 * Does nothing if that frame doesn't exist (e.g. real art without a blink frame).
 */
export function addBlinking(scene: Phaser.Scene, img: Phaser.GameObjects.Image): void {
  const base = img.texture.key;
  const closed = `${base}Blink`;
  if (!scene.textures.exists(closed)) return;
  const next = () =>
    scene.time.delayedCall(Phaser.Math.Between(1800, 4500), () => {
      if (!img.active) return;
      if (img.texture.key === base) {
        img.setTexture(closed);
        scene.time.delayedCall(140, () => img.active && img.texture.key === closed && img.setTexture(base));
      }
      next();
    });
  next();
}

/** Score counter pinned to the top-right: an icon and a number. */
export function addCounter(scene: Phaser.Scene, icon: string, iconScale = 1): (n: number) => void {
  scene.add.image(W - 150, 56, icon).setScale(iconScale).setScrollFactor(0).setDepth(1000);
  const t = scene.add.text(W - 110, 56, '0', textStyle(44)).setOrigin(0, 0.5).setScrollFactor(0).setDepth(1000);
  return (n: number) => {
    t.setText(String(n));
    scene.tweens.add({ targets: t, scale: { from: 1.4, to: 1 }, duration: 250 });
  };
}

/** Text that pops up and floats away ("+1", "Yay!"). World-space by default. */
export function floatText(scene: Phaser.Scene, x: number, y: number, msg: string, size = 40, color = '#ffffff'): void {
  const t = scene.add.text(x, y, msg, textStyle(size, color)).setOrigin(0.5).setDepth(900);
  scene.tweens.add({ targets: t, y: y - 80, alpha: 0, duration: 900, ease: 'Cubic.easeOut', onComplete: () => t.destroy() });
}

export function sparkleBurst(scene: Phaser.Scene, x: number, y: number, tint = 0xffffff): void {
  const p = scene.add.particles(x, y, 'sparkle', {
    speed: { min: 120, max: 260 },
    lifespan: 500,
    scale: { start: 1.2, end: 0 },
    tint,
    emitting: false,
  });
  p.setDepth(800);
  p.explode(14);
  scene.time.delayedCall(700, () => p.destroy());
}

/** A speech bubble that can follow a game object (used by Kitty Cat). */
export class SpeechBubble extends Phaser.GameObjects.Container {
  private bg: Phaser.GameObjects.Graphics;
  private label: Phaser.GameObjects.Text;
  private hideTimer?: Phaser.Time.TimerEvent;

  constructor(scene: Phaser.Scene) {
    super(scene, 0, 0);
    this.bg = scene.add.graphics();
    this.label = scene.add.text(0, 0, '', { fontFamily: FONT, fontSize: '28px', color: '#2b1d3a', align: 'center' }).setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setDepth(950).setVisible(false);
    scene.add.existing(this);
  }

  say(msg: string, ms = 1800): void {
    this.label.setText(msg);
    const w = this.label.width + 36;
    const h = this.label.height + 24;
    this.bg.clear();
    this.bg.fillStyle(0xffffff, 0.95).fillRoundedRect(-w / 2, -h / 2, w, h, 18);
    this.bg.fillTriangle(-10, h / 2 - 2, 10, h / 2 - 2, -16, h / 2 + 16);
    this.bg.lineStyle(3, 0xa8d8ff).strokeRoundedRect(-w / 2, -h / 2, w, h, 18);
    this.setVisible(true).setScale(0.6);
    this.scene.tweens.add({ targets: this, scale: 1, duration: 180, ease: 'Back.easeOut' });
    this.hideTimer?.remove();
    this.hideTimer = this.scene.time.delayedCall(ms, () => this.setVisible(false));
  }
}

/** Fill the screen with a vertical gradient (pinned, behind everything). */
export function gradientBackground(scene: Phaser.Scene, top: number, bottom: number): void {
  const g = scene.add.graphics().setScrollFactor(0).setDepth(-100);
  g.fillGradientStyle(top, top, bottom, bottom, 1);
  g.fillRect(0, 0, W, H);
}

/**
 * A big "Level 3!" banner pinned to the middle of the screen at the start of a level, with a row
 * of dots underneath showing how far through all the levels she is (filled = done or now).
 */
export function levelBanner(scene: Phaser.Scene, level: number, total?: number): void {
  const t = scene.add.text(0, 0, `Level ${level}!`, textStyle(84, '#fff176')).setOrigin(0.5);
  const parts: Phaser.GameObjects.GameObject[] = [t];
  if (total) {
    for (let i = 0; i < total; i++) {
      const x = (i - (total - 1) / 2) * 40;
      parts.push(scene.add.circle(x, 78, 13, i < level ? 0xfff176 : 0xffffff, i < level ? 1 : 0.35).setStrokeStyle(3, 0x7a2d5a));
    }
  }
  const c = scene.add.container(W / 2, H / 2 - 60, parts).setScrollFactor(0).setDepth(1500).setScale(0);
  for (const p of parts) (p as unknown as Phaser.GameObjects.Components.ScrollFactor).setScrollFactor(0);
  scene.tweens.add({ targets: c, scale: 1, duration: 450, ease: 'Back.easeOut' });
  scene.tweens.add({ targets: c, alpha: 0, y: c.y - 40, delay: 1700, duration: 500, onComplete: () => c.destroy() });
  sparkleBurst(scene, scene.cameras.main.scrollX + W / 2, scene.cameras.main.scrollY + H / 2 - 60, 0xfff176);
}

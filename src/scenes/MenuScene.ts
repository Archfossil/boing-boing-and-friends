import Phaser from 'phaser';
import { unlockAudio, boing, swish, pop, note } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { W, textStyle, gradientBackground, addMuteButton, addBlinking, sparkleBurst } from '../game/ui';

type Img = Phaser.GameObjects.Image;

interface Choice {
  scene: string;
  sprite: string;
  label: string;
  heroScale?: number; // default 1.3
  extraAt?: [number, number, number]; // where the friend's buddy stands: x, y, scale
  sfx: () => void;
  extra?: string;
  /** The friend's own little "let's go!" move when tapped. */
  react: (scene: Phaser.Scene, hero: Img, extra?: Img) => void;
}

const REACT_MS = 650; // how long the reaction plays before the game starts
const CARD_W = 360;
const CARD_H = 230;
/** Two rows of three cards. */
const cardPos = (i: number): [number, number] => [W * (0.2 + 0.3 * (i % 3)), i < 3 ? 335 : 590];

export class MenuScene extends Phaser.Scene {
  private leaving = false;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.leaving = false;
    gradientBackground(this, 0xffe4f1, 0xd6ecff);
    this.add.text(W / 2, 90, 'Boing-Boing & Friends', textStyle(72)).setOrigin(0.5);
    this.add.text(W / 2, 160, 'Tap a friend to play!', textStyle(32, '#7a2d5a', '#ffffff')).setOrigin(0.5);
    addMuteButton(this);
    playMusic('menu');
    // Browsers only allow sound after a tap: any first tap on the menu turns it on.
    this.input.once('pointerdown', () => unlockAudio());

    const choices: Choice[] = [
      {
        scene: 'BoingBoing', sprite: 'boing', extra: 'kitty', label: 'Bounce!', sfx: boing,
        // Boing-Boing does a big squishy bounce, Kitty hops along.
        react: (s, hero, kitty) => {
          s.tweens.add({ targets: hero, scaleX: { from: hero.scaleX * 1.25, to: hero.scaleX }, scaleY: { from: hero.scaleY * 0.75, to: hero.scaleY }, duration: 160 });
          s.tweens.add({ targets: hero, y: hero.y - 90, duration: 260, delay: 120, yoyo: true, ease: 'Quad.easeOut' });
          if (kitty) s.tweens.add({ targets: kitty, y: kitty.y - 50, duration: 200, delay: 220, yoyo: true, ease: 'Quad.easeOut' });
        },
      },
      {
        scene: 'Dumpling', sprite: 'dumpling', label: 'Swim!', heroScale: 1.1, sfx: swish,
        // Dumpling leaps and flips.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, y: hero.y - 70, duration: 300, yoyo: true, ease: 'Sine.easeOut' });
          s.tweens.add({ targets: hero, angle: { from: 0, to: -360 }, duration: 600, ease: 'Sine.easeInOut' });
        },
      },
      {
        scene: 'SushiCat', sprite: 'sushi', label: 'Sushi!', heroScale: 1.25, sfx: pop,
        // Sushi-cat wiggles happily.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => hero.setAngle(0) });
          s.tweens.add({ targets: hero, y: hero.y - 30, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
        },
      },
      {
        scene: 'MusicMoose', sprite: 'mani', label: 'Music!', heroScale: 0.85,
        sfx: () => [60, 64, 67].forEach((m, i) => setTimeout(() => note(m, 0.6), i * 90)),
        // Mani sways side to side, like he's dancing to a tune.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, angle: { from: -10, to: 10 }, duration: 160, yoyo: true, repeat: 1, onComplete: () => hero.setAngle(0) });
          s.tweens.add({ targets: hero, scaleY: { from: hero.scaleY * 0.85, to: hero.scaleY }, duration: 200, repeat: 1 });
        },
      },
      {
        scene: 'Art', sprite: 'floyd', label: 'Paint!', heroScale: 0.95, sfx: swish,
        // Floyd flaps and swoops up.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, scaleY: { from: hero.scaleY * 0.7, to: hero.scaleY }, duration: 110, repeat: 3 });
          s.tweens.add({ targets: hero, y: hero.y - 60, angle: -12, duration: 300, yoyo: true, ease: 'Sine.easeOut', onComplete: () => hero.setAngle(0) });
        },
      },
      {
        scene: 'Dance', sprite: 'taco', extra: 'peso', extraAt: [-128, 46, 0.62], label: 'Dance!', heroScale: 0.85,
        sfx: () => [60, 64, 67, 72].forEach((m, i) => setTimeout(() => note(m, 0.4), i * 80)),
        // Taco throws his flippers up and spins; Peso hops along.
        react: (s, hero, peso) => {
          s.tweens.add({ targets: hero, angle: { from: 0, to: 360 }, duration: 500, ease: 'Cubic.easeOut' });
          s.tweens.add({ targets: hero, y: hero.y - 40, duration: 200, yoyo: true, ease: 'Quad.easeOut' });
          if (peso) s.tweens.add({ targets: peso, y: peso.y - 40, duration: 200, delay: 200, yoyo: true, ease: 'Quad.easeOut' });
        },
      },
    ];

    choices.forEach((c, i) => {
      const [cx, cy] = cardPos(i);
      const card = this.add.container(cx, cy);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 0.85).fillRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 36);
      bg.lineStyle(6, 0xff8fc8).strokeRoundedRect(-CARD_W / 2, -CARD_H / 2, CARD_W, CARD_H, 36);
      // Friend on the left half, the word on the right half.
      const heroX = c.extra ? -50 : -85;
      const hero = this.add.image(heroX, 0, c.sprite).setScale(c.heroScale ?? 1.3);
      card.add([bg, hero]);
      let extra: Img | undefined;
      if (c.extra) {
        const [ex, ey, es] = c.extraAt ?? [-138, 46, 0.8];
        extra = this.add.image(ex, ey, c.extra).setScale(es);
        card.add(extra);
        addBlinking(this, extra);
      }
      card.add(this.add.text(100, 0, c.label, textStyle(40)).setOrigin(0.5));
      addBlinking(this, hero);

      const idle = this.tweens.add({ targets: hero, y: hero.y - 16, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      card.setSize(CARD_W, CARD_H).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        if (this.leaving) return; // one tap is enough
        this.leaving = true;
        unlockAudio();
        c.sfx();
        idle.stop();
        hero.y = 0;
        sparkleBurst(this, cx + heroX, cy - 30, 0xff8fc8);
        this.tweens.add({ targets: card, scale: 1.06, duration: 120, yoyo: true });
        c.react(this, hero, extra);
        this.time.delayedCall(REACT_MS, () => this.scene.start(c.scene));
      });
    });
  }
}

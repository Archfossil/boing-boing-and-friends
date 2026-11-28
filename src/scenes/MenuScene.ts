import Phaser from 'phaser';
import { unlockAudio, boing, swish, pop, note } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { W, H, textStyle, gradientBackground, addMuteButton, addBlinking, sparkleBurst } from '../game/ui';

type Img = Phaser.GameObjects.Image;

interface Choice {
  scene: string;
  sprite: string;
  label: string;
  x: number;
  heroScale?: number; // default 1.6
  sfx: () => void;
  extra?: string;
  /** The friend's own little "let's go!" move when tapped. */
  react: (scene: Phaser.Scene, hero: Img, extra?: Img) => void;
}

const REACT_MS = 650; // how long the reaction plays before the game starts
const CARD_W = 232;
const cardX = (i: number) => W * (0.1 + 0.2 * i); // five cards across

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
        scene: 'BoingBoing', sprite: 'boing', extra: 'kitty', label: 'Bounce!', x: cardX(0), sfx: boing,
        // Boing-Boing does a big squishy bounce, Kitty hops along.
        react: (s, hero, kitty) => {
          s.tweens.add({ targets: hero, scaleX: { from: hero.scaleX * 1.25, to: hero.scaleX }, scaleY: { from: hero.scaleY * 0.75, to: hero.scaleY }, duration: 160 });
          s.tweens.add({ targets: hero, y: hero.y - 90, duration: 260, delay: 120, yoyo: true, ease: 'Quad.easeOut' });
          if (kitty) s.tweens.add({ targets: kitty, y: kitty.y - 50, duration: 200, delay: 220, yoyo: true, ease: 'Quad.easeOut' });
        },
      },
      {
        scene: 'Dumpling', sprite: 'dumpling', label: 'Swim!', x: cardX(1), heroScale: 1.45, sfx: swish,
        // Dumpling leaps and flips.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, y: hero.y - 70, duration: 300, yoyo: true, ease: 'Sine.easeOut' });
          s.tweens.add({ targets: hero, angle: { from: 0, to: -360 }, duration: 600, ease: 'Sine.easeInOut' });
        },
      },
      {
        scene: 'SushiCat', sprite: 'sushi', label: 'Sushi!', x: cardX(2), sfx: pop,
        // Sushi-cat wiggles happily.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => hero.setAngle(0) });
          s.tweens.add({ targets: hero, y: hero.y - 30, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
        },
      },
      {
        scene: 'MusicMoose', sprite: 'mani', label: 'Music!', x: cardX(3), heroScale: 1.05,
        sfx: () => [60, 64, 67].forEach((m, i) => setTimeout(() => note(m, 0.6), i * 90)),
        // Mani sways side to side, like he's dancing to a tune.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, angle: { from: -10, to: 10 }, duration: 160, yoyo: true, repeat: 1, onComplete: () => hero.setAngle(0) });
          s.tweens.add({ targets: hero, scaleY: { from: hero.scaleY * 0.85, to: hero.scaleY }, duration: 200, repeat: 1 });
        },
      },
      {
        scene: 'Art', sprite: 'floyd', label: 'Paint!', x: cardX(4), heroScale: 1.25, sfx: swish,
        // Floyd flaps and swoops up.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, scaleY: { from: hero.scaleY * 0.7, to: hero.scaleY }, duration: 110, repeat: 3 });
          s.tweens.add({ targets: hero, y: hero.y - 60, angle: -12, duration: 300, yoyo: true, ease: 'Sine.easeOut', onComplete: () => hero.setAngle(0) });
        },
      },
    ];

    for (const c of choices) {
      const card = this.add.container(c.x, H * 0.58);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 0.85).fillRoundedRect(-CARD_W / 2, -190, CARD_W, 380, 40);
      bg.lineStyle(6, 0xff8fc8).strokeRoundedRect(-CARD_W / 2, -190, CARD_W, 380, 40);
      const hero = this.add.image(c.extra ? 24 : 0, -30, c.sprite).setScale(c.heroScale ?? 1.6);
      card.add([bg, hero]);
      let extra: Img | undefined;
      if (c.extra) {
        extra = this.add.image(-66, 44, c.extra).setScale(1);
        card.add(extra);
        addBlinking(this, extra);
      }
      card.add(this.add.text(0, 140, c.label, textStyle(48)).setOrigin(0.5));
      addBlinking(this, hero);

      const idle = this.tweens.add({ targets: hero, y: hero.y - 16, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      card.setSize(CARD_W, 380).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        if (this.leaving) return; // one tap is enough
        this.leaving = true;
        unlockAudio();
        c.sfx();
        idle.stop();
        hero.y = -30;
        sparkleBurst(this, c.x, H * 0.58 - 60, 0xff8fc8);
        this.tweens.add({ targets: card, scale: 1.06, duration: 120, yoyo: true });
        c.react(this, hero, extra);
        this.time.delayedCall(REACT_MS, () => this.scene.start(c.scene));
      });
    }
  }
}

import Phaser from 'phaser';
import { unlockAudio, boing, swish, pop } from '../audio/sfx';
import { playMusic } from '../audio/music';
import { W, H, textStyle, gradientBackground, addMuteButton, addBlinking, sparkleBurst } from '../game/ui';

type Img = Phaser.GameObjects.Image;

interface Choice {
  scene: string;
  sprite: string;
  label: string;
  x: number;
  sfx: () => void;
  extra?: string;
  /** The friend's own little "let's go!" move when tapped. */
  react: (scene: Phaser.Scene, hero: Img, extra?: Img) => void;
}

const REACT_MS = 650; // how long the reaction plays before the game starts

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
        scene: 'BoingBoing', sprite: 'boing', extra: 'kitty', label: 'Bounce!', x: W * 0.2, sfx: boing,
        // Boing-Boing does a big squishy bounce, Kitty hops along.
        react: (s, hero, kitty) => {
          s.tweens.add({ targets: hero, scaleX: { from: 2.5, to: 2 }, scaleY: { from: 1.5, to: 2 }, duration: 160 });
          s.tweens.add({ targets: hero, y: hero.y - 90, duration: 260, delay: 120, yoyo: true, ease: 'Quad.easeOut' });
          if (kitty) s.tweens.add({ targets: kitty, y: kitty.y - 50, duration: 200, delay: 220, yoyo: true, ease: 'Quad.easeOut' });
        },
      },
      {
        scene: 'Dumpling', sprite: 'dumpling', label: 'Swim!', x: W * 0.5, sfx: swish,
        // Dumpling leaps and flips.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, y: hero.y - 70, duration: 300, yoyo: true, ease: 'Sine.easeOut' });
          s.tweens.add({ targets: hero, angle: { from: 0, to: -360 }, duration: 600, ease: 'Sine.easeInOut' });
        },
      },
      {
        scene: 'SushiCat', sprite: 'sushi', label: 'Sushi!', x: W * 0.8, sfx: pop,
        // Sushi-cat wiggles happily.
        react: (s, hero) => {
          s.tweens.add({ targets: hero, angle: { from: -14, to: 14 }, duration: 110, yoyo: true, repeat: 2, onComplete: () => hero.setAngle(0) });
          s.tweens.add({ targets: hero, y: hero.y - 30, duration: 160, yoyo: true, repeat: 1, ease: 'Quad.easeOut' });
        },
      },
    ];

    for (const c of choices) {
      const card = this.add.container(c.x, H * 0.58);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 0.85).fillRoundedRect(-170, -190, 340, 380, 40);
      bg.lineStyle(6, 0xff8fc8).strokeRoundedRect(-170, -190, 340, 380, 40);
      const hero = this.add.image(c.extra ? 30 : 0, -30, c.sprite).setScale(2);
      card.add([bg, hero]);
      let extra: Img | undefined;
      if (c.extra) {
        extra = this.add.image(-90, 40, c.extra).setScale(1.3);
        card.add(extra);
        addBlinking(this, extra);
      }
      card.add(this.add.text(0, 140, c.label, textStyle(48)).setOrigin(0.5));
      addBlinking(this, hero);

      const idle = this.tweens.add({ targets: hero, y: hero.y - 16, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      card.setSize(340, 380).setInteractive({ useHandCursor: true });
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

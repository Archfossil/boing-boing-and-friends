import Phaser from 'phaser';
import { unlockAudio, boing, swish, pop } from '../audio/sfx';
import { W, H, textStyle, gradientBackground, addMuteButton } from '../game/ui';

interface Choice {
  scene: string;
  sprite: string;
  label: string;
  x: number;
  sfx: () => void;
  extra?: string;
}

export class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create(): void {
    gradientBackground(this, 0xffe4f1, 0xd6ecff);
    this.add.text(W / 2, 90, 'Boing-Boing & Friends', textStyle(72)).setOrigin(0.5);
    this.add.text(W / 2, 160, 'Tap a friend to play!', textStyle(32, '#7a2d5a', '#ffffff')).setOrigin(0.5);
    addMuteButton(this);

    const choices: Choice[] = [
      { scene: 'BoingBoing', sprite: 'boing', extra: 'kitty', label: 'Bounce!', x: W * 0.2, sfx: boing },
      { scene: 'Dumpling', sprite: 'dumpling', label: 'Swim!', x: W * 0.5, sfx: swish },
      { scene: 'SushiCat', sprite: 'sushi', label: 'Sushi!', x: W * 0.8, sfx: pop },
    ];

    for (const c of choices) {
      const card = this.add.container(c.x, H * 0.58);
      const bg = this.add.graphics();
      bg.fillStyle(0xffffff, 0.85).fillRoundedRect(-170, -190, 340, 380, 40);
      bg.lineStyle(6, 0xff8fc8).strokeRoundedRect(-170, -190, 340, 380, 40);
      const hero = this.add.image(c.extra ? 30 : 0, -30, c.sprite).setScale(2);
      card.add([bg, hero]);
      if (c.extra) card.add(this.add.image(-90, 40, c.extra).setScale(1.3));
      card.add(this.add.text(0, 140, c.label, textStyle(48)).setOrigin(0.5));

      this.tweens.add({ targets: hero, y: hero.y - 16, duration: 700 + Math.random() * 300, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });

      card.setSize(340, 380).setInteractive({ useHandCursor: true });
      card.on('pointerdown', () => {
        unlockAudio();
        c.sfx();
        this.tweens.add({
          targets: card,
          scale: 0.9,
          duration: 90,
          yoyo: true,
          onComplete: () => this.scene.start(c.scene),
        });
      });
    }
  }
}

import Phaser from 'phaser';
import { makeTextures } from '../game/textures';

export class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload(): void {
    // Real art goes here later, e.g.:
    // this.load.image('boing', 'assets/characters/boing.png');
    // Any key loaded here automatically replaces the placeholder in textures.ts.
  }

  create(): void {
    makeTextures(this);
    this.scene.start('Menu');
  }
}

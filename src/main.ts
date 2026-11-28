import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { BoingBoingScene } from './scenes/BoingBoingScene';
import { DumplingScene } from './scenes/DumplingScene';
import { SushiCatScene } from './scenes/SushiCatScene';
import { MusicMooseScene } from './scenes/MusicMooseScene';
import { ArtScene } from './scenes/ArtScene';
import { DanceScene } from './scenes/DanceScene';
import { TraceScene } from './scenes/TraceScene';
import { PlayroomScene } from './scenes/PlayroomScene';
import { W, H } from './game/ui';
import { fullscreenOnFirstTap, registerServiceWorker } from './game/device';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  backgroundColor: '#ffe4f1',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: W, height: H },
  physics: { default: 'arcade', arcade: { gravity: { x: 0, y: 1400 }, debug: false } },
  input: { activePointers: 3 },
  scene: [BootScene, MenuScene, BoingBoingScene, DumplingScene, SushiCatScene, MusicMooseScene, ArtScene, DanceScene, TraceScene, PlayroomScene],
});

fullscreenOnFirstTap();
registerServiceWorker();

// Handy for debugging in the browser console / automated playtests.
if (import.meta.env.DEV) (window as unknown as { game: Phaser.Game }).game = game;

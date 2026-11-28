// Background music: short, happy loops composed here and played with Web Audio,
// so there are no music files and no licensing to worry about.
// Quiet by default (MUSIC_VOLUME) and silenced by the same mute button as sound effects.
//
// Each tune is a list of 8th-note steps. Melody/bass entries are MIDI note numbers
// (60 = middle C) or 0 for a rest. To write a new tune, copy one and change the numbers.

import { audio, isMuted } from './sfx';

const MUSIC_VOLUME = 0.07; // overall music loudness (sound effects are ~0.2–0.35)
const LOOKAHEAD_S = 0.25; // how far ahead notes are scheduled
const TICK_MS = 80;

export type Theme = 'menu' | 'boing' | 'dumpling' | 'sushi' | 'art' | 'dance' | 'play';

interface Tune {
  bpm: number;
  melodyWave: OscillatorType;
  melody: number[]; // one entry per 8th note
  bass: number[]; // one entry per quarter note (every 2 melody steps)
}

const _ = 0;
const TUNES: Record<Theme, Tune> = {
  // Gentle and sunny, for picking a friend.
  menu: {
    bpm: 100,
    melodyWave: 'triangle',
    melody: [
      72, _, 76, _, 79, _, 76, _,   77, _, 74, _, 71, _, _, _,
      72, _, 76, _, 79, 81, 79, _,  77, 76, 74, _, 72, _, _, _,
    ],
    bass: [48, 55, 52, 55, 53, 57, 55, 50, 48, 55, 52, 55, 53, 55, 48, 48],
  },
  // Bouncy, for Boing-Boing's run.
  boing: {
    bpm: 132,
    melodyWave: 'square',
    melody: [
      67, _, 72, 72, 74, _, 76, _,  79, _, 76, _, 74, 72, 74, _,
      67, _, 72, 72, 74, _, 76, 79, 81, _, 79, 76, 74, _, 72, _,
    ],
    bass: [48, 48, 55, 55, 53, 53, 55, 55, 48, 48, 55, 55, 53, 55, 48, 48],
  },
  // Floaty and wavy, for Dumpling's swim.
  dumpling: {
    bpm: 92,
    melodyWave: 'sine',
    melody: [
      74, _, 77, _, 81, _, 79, 77,  76, _, 74, _, 72, _, _, _,
      74, _, 77, _, 81, _, 84, _,   83, 81, 79, _, 77, _, _, _,
    ],
    bass: [50, 57, 53, 57, 48, 55, 52, 55, 50, 57, 53, 57, 55, 55, 50, 50],
  },
  // Busy little kitchen tune for Sushi-cat.
  sushi: {
    bpm: 120,
    melodyWave: 'triangle',
    melody: [
      69, 72, 74, _, 76, _, 74, 72, 69, _, 67, _, 69, _, _, _,
      69, 72, 74, _, 76, 79, 76, 74, 72, _, 74, _, 69, _, _, _,
    ],
    bass: [45, 52, 45, 52, 48, 55, 43, 50, 45, 52, 45, 52, 48, 50, 45, 45],
  },
  // Bouncy disco groove for Taco's dance floor (kept simple so the pose notes stand out).
  dance: {
    bpm: 112,
    melodyWave: 'triangle',
    melody: [
      _, _, 67, _, _, _, 67, _,   _, _, 69, _, 67, _, _, _,
      _, _, 65, _, _, _, 65, _,   _, _, 64, _, 62, _, _, _,
    ],
    bass: [48, 48, 55, 48, 53, 53, 57, 53, 50, 50, 57, 50, 55, 55, 47, 55],
  },
  // Calm and echoey, for painting in Floyd's cave.
  art: {
    bpm: 84,
    melodyWave: 'sine',
    melody: [
      72, _, _, 76, _, _, 79, _,   77, _, 76, _, 74, _, _, _,
      71, _, _, 74, _, _, 77, _,   76, _, 74, _, 72, _, _, _,
    ],
    bass: [48, 55, 52, 55, 50, 57, 53, 57, 47, 55, 50, 55, 48, 55, 48, 48],
  },
  // Lazy and cosy, for the playroom (sparse, so the toy piano and dancing stand out).
  play: {
    bpm: 88,
    melodyWave: 'triangle',
    melody: [
      76, _, _, _, 79, _, _, _,   77, _, 76, _, 74, _, _, _,
      72, _, _, _, 76, _, _, _,   74, _, 72, _, 71, _, _, _,
    ],
    bass: [48, 55, 53, 57, 50, 57, 55, 59, 48, 55, 53, 57, 55, 50, 48, 48],
  },
};

let current: Theme | null = null;
let timer: number | undefined;
let step = 0;
let nextTime = 0;
let master: GainNode | null = null;

const hz = (midi: number) => 440 * Math.pow(2, (midi - 69) / 12);

function note(ac: AudioContext, out: AudioNode, wave: OscillatorType, midi: number, t: number, dur: number, vol: number): void {
  const o = ac.createOscillator();
  o.type = wave;
  o.frequency.value = hz(midi);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function tick(): void {
  const ac = audio();
  if (!ac || !current || !master) return;
  master.gain.value = isMuted() ? 0 : MUSIC_VOLUME;
  if (ac.state !== 'running') {
    nextTime = 0; // start fresh once audio is unlocked / resumed
    return;
  }
  if (nextTime < ac.currentTime) nextTime = ac.currentTime + 0.05;
  const tune = TUNES[current];
  const stepDur = 60 / tune.bpm / 2; // 8th note
  while (nextTime < ac.currentTime + LOOKAHEAD_S) {
    const m = tune.melody[step % tune.melody.length];
    // Square waves are buzzy, so play them softer.
    if (m) note(ac, master, tune.melodyWave, m, nextTime, stepDur * 1.6, tune.melodyWave === 'square' ? 0.35 : 0.8);
    if (step % 2 === 0) {
      const b = tune.bass[(step / 2) % tune.bass.length];
      if (b) note(ac, master, 'sine', b, nextTime, stepDur * 1.8, 0.9);
    }
    step++;
    nextTime += stepDur;
  }
}

/** Start a scene's tune (does nothing if it's already playing). */
export function playMusic(theme: Theme): void {
  const ac = audio();
  if (!ac) return;
  if (!master) {
    master = ac.createGain();
    master.connect(ac.destination);
  }
  if (current === theme) return;
  current = theme;
  step = 0;
  nextTime = 0;
  if (timer === undefined) timer = window.setInterval(tick, TICK_MS);
  tick();
}

export function stopMusic(): void {
  current = null;
  if (timer !== undefined) window.clearInterval(timer);
  timer = undefined;
}

// Phone locked / app switched: pause all audio, resume when back.
document.addEventListener('visibilitychange', () => {
  const ac = audio();
  if (!ac) return;
  if (document.hidden) void ac.suspend();
  else void ac.resume().catch(() => {});
});

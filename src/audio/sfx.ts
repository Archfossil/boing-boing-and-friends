// All sound effects are synthesized with the Web Audio API, so the game works
// with zero audio files. Real recorded/produced sounds can replace these later
// (see docs/ART_AND_AUDIO.md) — keep the same function names so callers don't change.

let ctx: AudioContext | null = null;
const MUTE_KEY = 'boing.muted';
let muted = readMuted();

function readMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false; // storage blocked (private mode) — just default to sound on
  }
}
const lastPlayed: Record<string, number> = {};

/** Call from a user gesture (first tap) — mobile browsers require it. */
export function unlockAudio(): void {
  const ac = audio();
  if (ac && ac.state === 'suspended') void ac.resume();
}

/** Mute/unmute all sounds. Remembered between visits. */
export function setMuted(m: boolean): void {
  muted = m;
  try {
    localStorage.setItem(MUTE_KEY, m ? '1' : '0');
  } catch {
    // storage blocked — the setting just lasts for this visit
  }
}
export function isMuted(): boolean {
  return muted;
}

/** The shared audio context (music.ts uses it too). Null if the browser has no Web Audio. */
export function audio(): AudioContext | null {
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

/** Returns the context if we should play now (not muted, not on cooldown). */
function ready(name: string, cooldownMs = 0): AudioContext | null {
  if (muted) return null;
  const ac = audio();
  if (!ac) return null;
  const now = performance.now();
  if (cooldownMs && now - (lastPlayed[name] ?? 0) < cooldownMs) return null;
  lastPlayed[name] = now;
  return ac;
}

function noise(ac: AudioContext, seconds: number): AudioBuffer {
  const buf = ac.createBuffer(1, Math.ceil(ac.sampleRate * seconds), ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

/** Snake: a soft "hissssss" — filtered white noise with a slow fade. */
export function hiss(): void {
  const ac = ready('hiss', 1200);
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise(ac, 1.1);
  const hp = ac.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 2500;
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(5500, t);
  bp.frequency.linearRampToValueAtTime(7000, t + 1.0);
  bp.Q.value = 0.9;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.35, t + 0.12);
  g.gain.setValueAtTime(0.35, t + 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 1.05);
  src.connect(hp).connect(bp).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 1.1);
}

/** Spider: "skitter-skitter" — a quick, uneven burst of tiny clicks. */
export function skitter(): void {
  const ac = ready('skitter', 900);
  if (!ac) return;
  const t0 = ac.currentTime;
  const clickBuf = noise(ac, 0.03);
  let t = t0;
  for (let i = 0; i < 14; i++) {
    t += 0.025 + Math.random() * 0.035;
    const src = ac.createBufferSource();
    src.buffer = clickBuf;
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2200 + Math.random() * 2500;
    bp.Q.value = 6;
    const g = ac.createGain();
    const vol = 0.25 + Math.random() * 0.25;
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t);
    src.stop(t + 0.03);
  }
}

function tone(type: OscillatorType, freqs: [number, number][], dur: number, vol = 0.25, name = 'tone', cooldownMs = 0): void {
  const ac = ready(name, cooldownMs);
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freqs[0][1], t);
  for (const [at, f] of freqs) o.frequency.exponentialRampToValueAtTime(f, t + at);
  const g = ac.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + dur);
}

/** Boing-Boing's jump. */
export function boing(): void {
  tone('sine', [[0, 220], [0.08, 620], [0.25, 380]], 0.3, 0.3, 'boing', 60);
}

/** Big springy mushroom launch: a long, wobbly "boiiiing!". */
export function bigBoing(): void {
  const ac = ready('bigBoing', 200);
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sine';
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(700, t + 0.18);
  o.frequency.exponentialRampToValueAtTime(420, t + 0.6);
  const wobble = ac.createOscillator();
  wobble.frequency.value = 14;
  const depth = ac.createGain();
  depth.gain.value = 40;
  wobble.connect(depth).connect(o.frequency);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.3, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
  o.connect(g).connect(ac.destination);
  o.start(t);
  wobble.start(t);
  o.stop(t + 0.65);
  wobble.stop(t + 0.65);
}

/** Collected a ring / heart. */
export function ding(): void {
  tone('triangle', [[0, 880], [0.1, 1320]], 0.35, 0.22, 'ding', 40);
}

/** Caught an ingredient. */
export function pop(): void {
  tone('sine', [[0, 500], [0.06, 900]], 0.12, 0.25, 'pop', 30);
}

/** Bumped into a baddie — gentle, never scary. */
export function bonk(): void {
  tone('square', [[0, 300], [0.2, 150]], 0.25, 0.08, 'bonk', 300);
}

/** Celebration jingle (sushi roll done, milestone reached). */
export function yay(): void {
  const notes = [523, 659, 784, 1047];
  notes.forEach((f, i) => setTimeout(() => tone('triangle', [[0, f], [0.15, f]], 0.25, 0.2, `yay${i}`), i * 110));
}

/** Big splash: Dumpling jumping out of / diving back into the water. */
export function splash(): void {
  const ac = ready('splash', 150);
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise(ac, 0.6);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(3500, t);
  lp.frequency.exponentialRampToValueAtTime(400, t + 0.55);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.28, t + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
  src.connect(lp).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 0.6);
}

/** Water splash / swim stroke. */
export function swish(): void {
  const ac = ready('swish', 250);
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise(ac, 0.3);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(1800, t);
  lp.frequency.exponentialRampToValueAtTime(300, t + 0.3);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.15, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.3);
  src.connect(lp).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 0.3);
}

/** Boost pad: a quick rising "zooom!". */
export function zoom(): void {
  const ac = ready('zoom', 250);
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator();
  o.type = 'sawtooth';
  o.frequency.setValueAtTime(180, t);
  o.frequency.exponentialRampToValueAtTime(900, t + 0.3);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(800, t);
  lp.frequency.exponentialRampToValueAtTime(3000, t + 0.3);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.12, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
  o.connect(lp).connect(g).connect(ac.destination);
  o.start(t);
  o.stop(t + 0.4);
}

/** Loop-de-loop: a long sliding "wheeee!". */
export function whee(): void {
  tone('sine', [[0, 500], [0.35, 1200], [0.8, 700]], 0.85, 0.22, 'whee', 400);
}

/** Mani's keyboard: a soft, bell-ish piano note. `midi` 60 = middle C. */
export function note(midi: number, dur = 0.9): void {
  const ac = ready(`note${midi}`, 40);
  if (!ac) return;
  const t = ac.currentTime;
  const f = 440 * Math.pow(2, (midi - 69) / 12);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.26, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  g.connect(ac.destination);
  const partials: [OscillatorType, number, number][] = [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 3, 0.12]];
  for (const [type, mult, vol] of partials) {
    const o = ac.createOscillator();
    o.type = type;
    o.frequency.value = f * mult;
    const og = ac.createGain();
    og.gain.value = vol;
    o.connect(og).connect(g);
    o.start(t);
    o.stop(t + dur);
  }
}

/** Dumpling blows a coral / water ring forward: a quick airy "puhh!". */
export function blow(): void {
  const ac = ready('blow', 150);
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise(ac, 0.35);
  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(600, t);
  bp.frequency.exponentialRampToValueAtTime(2400, t + 0.25);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.3, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.33);
  src.connect(bp).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 0.35);
}

/** Sushi-cat's knife: a soft wooden "chok!". */
export function chop(): void {
  const ac = ready('chop', 80);
  if (!ac) return;
  const t = ac.currentTime;
  const src = ac.createBufferSource();
  src.buffer = noise(ac, 0.12);
  const lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 1800;
  const g = ac.createGain();
  g.gain.setValueAtTime(0.35, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
  src.connect(lp).connect(g).connect(ac.destination);
  src.start(t);
  src.stop(t + 0.12);
  tone('sine', [[0, 180], [0.08, 70]], 0.12, 0.25, 'chopThump');
}

/** Taco claps his flippers: a soft double "clap". */
export function clap(): void {
  const ac = ready('clap', 120);
  if (!ac) return;
  const t0 = ac.currentTime;
  for (const dt of [0, 0.03]) {
    const t = t0 + dt;
    const src = ac.createBufferSource();
    src.buffer = noise(ac, 0.08);
    const bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1400;
    bp.Q.value = 1.1;
    const g = ac.createGain();
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    src.connect(bp).connect(g).connect(ac.destination);
    src.start(t);
    src.stop(t + 0.08);
  }
}

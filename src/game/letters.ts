// Capital letters as finger-tracing strokes, plus the words traced between levels.
// Each letter is a list of strokes (traced one at a time, in order, in the direction
// a child is usually taught). Points are in a box about 100 wide × 140 tall, y down.

export type Stroke = [number, number][];

/** A straight-line stroke through x,y pairs. */
function L(...n: number[]): Stroke {
  const out: Stroke = [];
  for (let i = 0; i < n.length; i += 2) out.push([n[i], n[i + 1]]);
  return out;
}

/** An arc of an ellipse from angle a0 to a1 (degrees; 0 = right, 90 = down, -90 = up). */
function arc(cx: number, cy: number, rx: number, ry: number, a0: number, a1: number): Stroke {
  const out: Stroke = [];
  const steps = Math.max(2, Math.ceil(Math.abs(a1 - a0) / 6));
  for (let i = 0; i <= steps; i++) {
    const a = ((a0 + ((a1 - a0) * i) / steps) * Math.PI) / 180;
    out.push([cx + rx * Math.cos(a), cy + ry * Math.sin(a)]);
  }
  return out;
}

/** Join pieces into one continuous stroke. */
function join(...parts: Stroke[]): Stroke {
  return parts.flat();
}

const bump = (top: number, bottom: number, x: number) => {
  const r = (bottom - top) / 2;
  return join(L(0, top, x, top), arc(x, top + r, 42, r, -90, 90), L(x, bottom, 0, bottom));
};

export const LETTERS: Record<string, Stroke[]> = {
  A: [L(0, 140, 50, 0, 100, 140), L(25, 85, 75, 85)],
  B: [L(0, 0, 0, 140), bump(0, 70, 48), bump(70, 140, 52)],
  C: [arc(58, 70, 56, 70, -40, -320)],
  D: [L(0, 0, 0, 140), join(L(0, 0, 40, 0), arc(40, 70, 55, 70, -90, 90), L(40, 140, 0, 140))],
  E: [L(0, 0, 0, 140), L(0, 0, 85, 0), L(0, 70, 70, 70), L(0, 140, 85, 140)],
  F: [L(0, 0, 0, 140), L(0, 0, 85, 0), L(0, 70, 70, 70)],
  G: [join(arc(58, 70, 56, 70, -40, -360), L(114, 70, 70, 70))],
  H: [L(0, 0, 0, 140), L(90, 0, 90, 140), L(0, 70, 90, 70)],
  I: [L(40, 0, 40, 140), L(10, 0, 70, 0), L(10, 140, 70, 140)],
  J: [join(L(70, 0, 70, 100), arc(40, 100, 30, 40, 0, 180))],
  K: [L(0, 0, 0, 140), L(85, 0, 0, 80), L(25, 62, 90, 140)],
  L: [L(0, 0, 0, 140, 80, 140)],
  M: [L(0, 140, 0, 0, 55, 90, 110, 0, 110, 140)],
  N: [L(0, 140, 0, 0, 90, 140, 90, 0)],
  O: [arc(55, 70, 55, 70, -90, -450)],
  P: [L(0, 0, 0, 140), bump(0, 74, 45)],
  Q: [arc(55, 70, 55, 70, -90, -450), L(65, 105, 110, 145)],
  R: [L(0, 0, 0, 140), bump(0, 74, 45), L(35, 74, 90, 140)],
  S: [join(arc(52, 36, 46, 36, -25, -270), arc(52, 106, 48, 34, -90, 155))],
  T: [L(0, 0, 100, 0), L(50, 0, 50, 140)],
  U: [join(L(0, 0, 0, 95), arc(45, 95, 45, 45, 180, 0), L(90, 95, 90, 0))],
  V: [L(0, 0, 50, 140, 100, 0)],
  W: [L(0, 0, 28, 140, 60, 40, 92, 140, 120, 0)],
  X: [L(0, 0, 100, 140), L(100, 0, 0, 140)],
  Y: [L(0, 0, 50, 70), L(100, 0, 50, 70, 50, 140)],
  Z: [L(0, 0, 100, 0, 0, 140, 100, 140)],
};

/** How wide a letter is (its rightmost point). */
export function letterWidth(ch: string): number {
  let w = 0;
  for (const s of LETTERS[ch] ?? []) for (const [x] of s) w = Math.max(w, x);
  return w;
}

/**
 * Words traced between levels: short and friendly, 3 letters first, then some 4-letter ones.
 * The level number picks the word, so every level has its own.
 */
export const TRACE_WORDS = [
  'CAT', 'SUN', 'DOG', 'MOM', 'DAD', 'HAT', 'BUS', 'PIG', 'COW', 'BEE', 'FOX', 'OWL', 'CUP', 'HUG', 'YES', 'BIG',
  'STAR', 'FISH', 'TREE', 'BOAT', 'MOON', 'CAKE', 'FROG', 'BALL', 'KITE', 'DUCK', 'JUMP', 'LOVE', 'ZOOM', 'WAVE',
];

export function wordForLevel(level: number): string {
  return TRACE_WORDS[(level - 1) % TRACE_WORDS.length];
}

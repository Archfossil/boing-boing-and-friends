// Remembers which level she's on in each game, on this device only (localStorage).
// Levels never end, so this just keeps counting up.

const KEY = 'boing.level.';

/** Boing-Boing and Dumpling each have this many levels; after the last one it starts again at 1. */
export const LEVEL_COUNT = 10;
const memory: Record<string, number> = {}; // used if storage is blocked (private mode)

export function loadLevel(game: string): number {
  try {
    const n = parseInt(localStorage.getItem(KEY + game) ?? '', 10);
    if (Number.isFinite(n) && n >= 1) return ((n - 1) % LEVEL_COUNT) + 1;
  } catch {
    // storage blocked — fall through to this visit's memory
  }
  return memory[game] ?? 1;
}

export function saveLevel(game: string, level: number): void {
  level = ((level - 1) % LEVEL_COUNT) + 1; // after the last level, back to level 1
  memory[game] = level;
  try {
    localStorage.setItem(KEY + game, String(level));
  } catch {
    // storage blocked — progress just lasts for this visit
  }
}

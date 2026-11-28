// Remembers which level she's on in each game, on this device only (localStorage).
// Levels never end, so this just keeps counting up.

const KEY = 'boing.level.';
const memory: Record<string, number> = {}; // used if storage is blocked (private mode)

export function loadLevel(game: string): number {
  try {
    const n = parseInt(localStorage.getItem(KEY + game) ?? '', 10);
    if (Number.isFinite(n) && n >= 1) return n;
  } catch {
    // storage blocked — fall through to this visit's memory
  }
  return memory[game] ?? 1;
}

export function saveLevel(game: string, level: number): void {
  memory[game] = level;
  try {
    localStorage.setItem(KEY + game, String(level));
  } catch {
    // storage blocked — progress just lasts for this visit
  }
}

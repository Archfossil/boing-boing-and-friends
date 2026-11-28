// Phone-only setup: fullscreen + landscape lock, and offline support.
// Everything here is best-effort — unsupported browsers (e.g. iPhone Safari,
// which has no Fullscreen API for pages) simply keep playing as normal.

const isTouchDevice = () => window.matchMedia('(pointer: coarse)').matches;
const isStandalone = () =>
  window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches ||
  (navigator as unknown as { standalone?: boolean }).standalone === true;

/**
 * On phones, go fullscreen and lock to landscape on the first tap.
 * Browsers only allow this inside a real user gesture, so it hooks the native
 * `pointerup` event rather than Phaser's input (which runs inside the game loop).
 */
export function fullscreenOnFirstTap(): void {
  if (!isTouchDevice() || isStandalone()) return;
  const go = () => {
    const el = document.documentElement;
    if (!document.fullscreenElement && el.requestFullscreen) {
      el.requestFullscreen({ navigationUI: 'hide' })
        .then(() => lockLandscape())
        .catch(() => {});
    }
  };
  document.addEventListener('pointerup', go, { once: true });
}

function lockLandscape(): void {
  const o = screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> };
  o?.lock?.('landscape').catch(() => {});
}

/** Cache the game so it keeps working with no Wi-Fi (production builds only). */
export function registerServiceWorker(): void {
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

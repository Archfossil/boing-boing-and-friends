# CLAUDE.md — Boing-Boing & Friends

A gentle, physics-based phone game made by a parent for their **5-year-old daughter**,
starring her real stuffed animals. Read this whole file before changing anything.

## The player (the most important constraint)

- She is **5**. She may not read yet. Every screen must work with **taps, holds and slides only**.
- **No losing.** No game over, no lives, no timers that run out, no score going down.
  Mistakes cost a moment (a bump, a wobble, "Oopsie!") and play continues.
- Baddies (Snakes, Spiders) are **silly, not scary**: cute faces, soft sounds, no blood, no death.
- Big touch targets (≥ 72 px at 1280×720 design size), big text, bright colors, lots of
  sparkles/sounds for doing good things.
- Sessions are short and can be quit any time via the 🏠 home button.
- No ads, no in-app purchases, no network calls, no tracking, no accounts. Ever.
- **No voices / text-to-speech.** Words are taught visually (see Floyd's typing game).

## Tech stack

- **Phaser 3.90** (TypeScript) + **Vite**. Arcade physics by default.
  Matter.js is available in Phaser if a scene needs real stacking/rolling physics — enable it per-scene.
- Design resolution **1280×720 landscape**, `Scale.FIT`. Portrait phones see a "turn sideways" overlay.
- Deployed as a static site (GitHub Pages) so it can be played in a phone browser and
  "Added to Home Screen" (PWA manifest in `public/`).

## Commands

```
npm install
npm run dev        # dev server on your LAN (--host) — open the printed Network URL on a phone
npm run build      # typecheck + production build into dist/
npm run typecheck
```

In dev mode the Phaser game is exposed as `window.game` for debugging.
Useful in a browser console / automated playtest:
```js
game.scene.start('BoingBoing')               // jump straight to a scene
game.loop.sleep(); let T = performance.now();
for (let i = 0; i < 600; i++) game.step(T += 16.67, 16.67)   // fast-forward 10s deterministically
```
(Note: tweens run on real time, so fast-forwarding doesn't advance tweens.)

## Layout

```
src/
  main.ts                 Phaser game config + scene list
  audio/sfx.ts            ALL sound effects, synthesized with Web Audio (hiss, skitter, boing, ding, ...)
  audio/music.ts          Background tunes composed in code; each scene calls playMusic(<theme>) in create()
  game/characters.ts      Cast, colors, Kitty Cat's lines — single source of truth
  game/textures.ts        Placeholder art drawn in code, keyed by texture name
  game/ui.ts              Shared UI: home button, counter, speech bubble, sparkles, text styles, level banner
  game/letters.ts         Capital letters as tracing strokes + the words traced between levels
  game/progress.ts        Remembers each game's level on the device (localStorage)
  scenes/
    BootScene.ts          Loads real art (when it exists) then generates placeholders
    MenuScene.ts          Pick-a-friend screen (4 cards, then 2 cards + a wide Playroom card)
    BoingBoingScene.ts    Speedy explorable platformer (hills, loops, springs, 2 levels) with Kitty Cat
    DumplingScene.ts      Dumpling's Dive: scrolling seas with rock paths, coral blast, water rings (2 levels)
    SushiCatScene.ts      Catch ingredients, then cook by tracing dotted lines (sushi, pizza, fries, mac & cheese)
    MusicMooseScene.ts    Mani the Music Moose: falling notes onto a rainbow keyboard; notes wait for her
    ArtScene.ts           Floyd's Cave Paintings: paint, then type the word for it on a little keyboard
    DanceScene.ts         Taco's Dance Floor: copy Taco's dance moves with Peso (memory game)
    TraceScene.ts         "Trace the word" between levels (shared by Boing-Boing and Dumpling)
    PlayroomScene.ts      The Playroom: everyone together; pick up / toss friends, furniture to land on, idle play
docs/                     Design docs — read GAME_DESIGN.md and CHARACTERS.md before gameplay work
public/                   Static files (manifest, icon, future assets/)
```

## Conventions

- **Art swap contract:** placeholder textures are generated under fixed keys
  (`boing`, `kitty`, `dumpling`, `sushi`, `mani`, `floyd`, `taco`, `peso`, `snake`, `spider`, `shrimp`, `ring`, …).
  To add real art, load an image with the same key in `BootScene.preload()`; `makeTextures`
  skips keys that already exist. Don't rename keys without updating every scene.
- **Sound contract:** call the named functions in `audio/sfx.ts` (`hiss()`, `skitter()`, …).
  Snakes must always **hiss**; spiders must always **skitter**. If you replace synthesized
  sounds with files, keep the function names.
- Blinking: `addBlinking(scene, image)` swaps to the `<key>Blink` frame made in `textures.ts`; real art without a blink frame just doesn't blink.
- Character colors live in `game/characters.ts` `COLORS` — don't hard-code new character colors elsewhere.
- Scenes are reused by Phaser on restart: **reset all instance state at the top of `create()`.**
- Tunable numbers (speeds, gaps, spawn rates) are `const`s at the top of each scene — keep them there
  so a parent can tweak difficulty easily.
- Keep each mini-game self-contained in its scene file; share only via `game/` and `audio/`.
- `npm run build` must pass (strict TypeScript) before committing.

## Gotchas learned so far

- In Arcade physics, a **circle body on flat static ground slowly sinks** if the sprite is also being
  scaled every frame. (Boing-Boing no longer uses Arcade: see the next point.)
- **Boing-Boing's scene has its own little physics**, not Arcade bodies: the ground is a smooth height-field
  (`Terrain.sample(x)` → height + slope), so she can run up/down hills, keep momentum and ride loops.
  Levels are plain data (`LevelSpec`) at the top of `BoingBoingScene.ts` — add points/platforms/springs there.
  Loops need flat ground ~240px before and ~360px after the entry x.
- **Levels:** Boing-Boing and Dumpling have 10 levels each (`LEVEL_COUNT`, game/progress.ts). 1–2 are
  hand-built; 3–10 come from `generateLevel(n)` / `generateDive(n)` — building blocks seeded by the
  level number, added until the level is as long as 1–2 (`GEN_LENGTH`), themes cycling.
  When adding a block, keep its rules (Dumpling: ≥110px open water; Boing: holes ≤250px, loops on
  flat ground). A level ends → `scene.launch('Trace', …)` + `scene.pause()`; Trace restarts the game.
- Dumpling's scene also has its own physics (no Arcade): the sea is `DiveLevel` data — sand curve, cave
  ceilings and rock islands — and `stayInWater()` keeps her inside open water. Keep ≥110px gaps.
- `physics.add.collider(group, single, cb)` calls `cb(single, groupChild)` — Phaser puts the single
  object first. Put the single object first yourself so arguments read naturally.
- Mobile browsers block audio until a tap: `unlockAudio()` is called from the menu's first tap.
- **Buttons inside a screen-pinned container must be pinned too.** Phaser tests taps using each
  child's own scroll factor, so `container.setScrollFactor(0)` alone makes the buttons inside
  untappable once the camera scrolls. Use `pinAll()` (ArtScene) or set it on every child.
- Mani's scene calls `stopMusic()` instead of `playMusic()` — her keyboard playing is the music there.
- **Playroom picking:** Phaser can't sort taps between children of *different containers* (it picked
  whoever, not the front one), so the Playroom does its own: one scene-level `pointerdown` → `press()`
  picks the friend whose middle is nearest the finger, else a furniture `zone`. Each friend is a
  `Body` (feet position + velocity + `state`); `gen` is bumped on every interrupt so stale
  `delayedCall`s can tell they're out of date. Room layout and tunables are consts at the top.

## Automated playtests

- Always fully mute them: start the headless browser with `--mute-audio` **and** set
  `localStorage['boing.muted'] = '1'` before the game loads.
- `game.scene.start(...)` from the console leaves the Menu running underneath — stop it first
  (`game.scene.stop('Menu')`) or clicks will land on menu cards.
- Give clicks ~250ms to be processed before reading game state back.

## Working on this repo

- Pick up work from GitHub Issues (milestones = roadmap phases, see `docs/ROADMAP.md`).
- Test on a real phone when you change controls (`npm run dev`, open the Network URL).
- When adding a feature, ask: "Could a 5-year-old do this without help?" If not, simplify.

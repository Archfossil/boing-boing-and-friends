# Art & Audio Pipeline

## Replacing placeholder art

All sprites are currently drawn in code in `src/game/textures.ts`. To use real art:

1. Put a PNG (transparent background) in `public/assets/characters/` (or `items/`, `bg/`).
   Recommended size: ~2× the placeholder size listed below, the scene scales it.
2. Load it in `BootScene.preload()` **with the same key**:
   ```ts
   this.load.image('boing', 'assets/characters/boing.png');
   ```
3. That's it — `makeTextures()` skips keys that already exist. Adjust physics body sizes in the
   scene if the new image's proportions differ.

| Key | Placeholder size | Used in |
|---|---|---|
| `boing` | 96×96 | Menu, BoingBoing |
| `kitty` | 80×80 | Menu, BoingBoing |
| `dumpling` | 140×80 | Menu, Dumpling |
| `sushi` | 80×120 | Menu, SushiCat |
| `mani` | 160×180 (front-facing) | Menu, MusicMoose |
| `floyd` | 170×120 (faces right) | Menu, Art |
| `taco`, `peso` | 150×165 (whole penguin, front-facing) | Menu |
| `pengBody`, `pengFlipper`, `scarf`, `kerchief` | 130×165, 28×76 (scarf/kerchief drawn white, tinted per penguin) | Dance (posable penguins) |
| `btnBrush`, `btnCards`, `brushDot` | 96×96, 36×36 | Art (Floyd's cave) |
| `snake` | 120×56 (faces **left**) | BoingBoing, Dumpling |
| `spider` | 80×64 | BoingBoing, SushiCat |
| `shrimp`, `rice`, `nori`, `salmon`, `avocado`, `cucumber` | ~48×44 | SushiCat (shrimp also Dumpling) |
| `roll` | 64×64 | SushiCat |
| `knife`, `spoon`, `sushiLog`, `mat`, `rollingPin` | 40×150, 44×150, 240×70, 280×160, 150×30 | SushiCat cooking |
| `dough`, `tomato`, `cheese`, `potato`, `chicken`, `macaroni`, `milk` | ~50×48 | SushiCat comfort-food ingredients |
| `ring`, `heart`, `bubble`, `sparkle`, `home` | various | UI / pickups |
| `coral`, `waterRing`, `chest`, `chestOpen` | 64×72 (pale, tinted), 90×90, 130×100/130 | Dumpling's Dive |
| `grass`, `hills`, `seaweed` | tiles | backgrounds |
| `mushroom`, `boostPad`, `tree`, `goal` | 112×80, 100×30, 160×220, 200×340 (bottom-centre origin) | BoingBoing level pieces |
| `btnLeft`, `btnRight`, `btnJump`, `replay` | 150×150, 160×160 | BoingBoing on-screen controls |
| `noteGem` | 72×72 (white — tinted per lane) | MusicMoose falling notes, counter icon |
| `playTable`, `playChair`, `toyPiano`, `poolBack`, `poolFront`, `trampoline` | 190×95, 80×110, 190×110, 250×50, 250×74, 170×70 (bottom-centre origin; keep the seat/top heights) | Playroom furniture |
| `toyBall`, `cookie`, `pizzaSlice` | 64×64, 48×48, 52×52 | Playroom ball and snacks |
| `songBun`, `songLamb`, `songStar`, `songBell`, `songSun`, `songSleepy`, `songMoon`, `songRowboat`, `songBridge`, `songCow`, `songSunrise`, `songViolin`, `songsBtn` | 120×120, 72×72 | MusicMoose song cards and ♪ button |

### Making art from the real stuffed animals (fun parent project)

- Photograph each stuffie on a plain background in good light, facing right.
- Remove the background (any background-remover tool), crop, export PNG.
- Or: use the photos as reference for simple illustrated versions, so they match the cute flat style.
- Optional animation: 2–4 frame spritesheets (idle, jump, hurt) → `this.load.spritesheet(...)`.

## Audio

Sounds are synthesized in `src/audio/sfx.ts` so they work offline with no files.

To replace one with a recording:
1. Put `hiss.mp3` (and an `.ogg`) in `public/assets/audio/`.
2. Load with `this.load.audio('hiss', [...])` in BootScene.
3. Change the body of `hiss()` to play it (e.g. via a stored reference to `game.sound`). **Keep the function name.**

Ideas: parent/child recording the voices — "Boing!", "Meow!", "Yum, shrimp!" — would make it extra special.
Music: a short, happy, looping track per game, quiet by default, with a mute toggle.
Only use music/sfx you made yourself or that are explicitly CC0 / royalty-free.

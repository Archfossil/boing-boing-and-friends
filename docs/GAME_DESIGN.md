# Game Design — Boing-Boing & Friends

## Vision

A cozy collection of tiny physics games starring a little girl's real stuffed animals.
She picks a friend on the menu and plays that friend's game for as long as she likes.
Everything bounces, wobbles and sparkles. Nothing punishes her.

**Design pillars**

1. **Toddler-proof controls** — one gesture per game (tap, hold, or slide). Boing-Boing's adventure is the
   one "big kid" exception: hold ◀ ▶ and tap to jump, with very forgiving rules.
2. **Never lose** — mistakes are a bump, not an ending.
3. **Juicy feedback** — every good action gets a sound + sparkle + bounce.
4. **Her friends, her world** — the characters should feel like *her* stuffies.
5. **Endless & gentle** — no levels to fail; difficulty ramps very slowly, if at all.

## Structure

```
Menu (pick a friend)
 ├── Boing-Boing's Big Adventure     (with Kitty Cat)  — speedy explorable platformer
 ├── Dumpling's Ring Swim                               — underwater swimmer
 ├── Sushi-cat's Sushi Shop                             — catch & cook
 └── Mani the Music Moose's Keyboard                    — falling-notes music game
```

Planned later: a "Friends" sticker book (collect stickers from all games), and the
villains showing up as silly cameos everywhere.

---

## 1. Boing-Boing's Big Adventure — speedy explorable platformer

| | |
|---|---|
| Control | **Hold ◀ / ▶** (big zones bottom-left) to run. **Tap the right half** of the screen to jump; tap again in the air for a double jump. Arrow keys / A-D + Space on a computer. |
| Movement | Momentum on rolling hills: downhill speeds her up, uphill slows her. Fast enough → she curls into a rolling ball. |
| Goal | Run to the big **heart balloon** at the end of the level. Hearts everywhere to collect; every 15 → celebration. A big ↻ button then starts the next level. |
| Set pieces | **Boost pads** (zoom!), **loop-de-loops** (always succeed — she's given enough speed), **springy mushrooms** (straight up to the high route, or tilted to fly forward), floating & **moving platforms**. |
| Routes | Each level has a **high route** (mushroom → platforms, more hearts) and a **low route** (rolling hills); both lead on. |
| Baddies | Green **Snakes** patrol the ground (hiss). Black **Spiders** dangle on threads (skitter). |
| Bop! | Landing on a baddie (or rolling into it fast) bops it: it spins away dizzy, she bounces, +1 heart. |
| Bumping a baddie | Walking into one = small knock-back, blink, "Oopsie!" — nothing is lost. |
| Holes | Kitty says "Jump!" before each one. Falling in: Kitty catches her and pops her onto the next ground. |
| Kitty Cat | Runs along Boing-Boing's exact path a moment behind (even round loops). Warns about baddies (and plays their sound), sometimes **shoos** them away, points "This way!" if she stands still for a while. |

**Levels** are data (`LevelSpec`) at the top of `BoingBoingScene.ts`: ground pieces made of points
(smooth hills between them, or `'lin'` for a straight ramp), platforms, springs, boost pads, loops,
hearts, snakes and spiders, plus a colour theme. Currently: **Meadow Hills** and **Sunset Valley**.
Finishing one goes to the next; the game remembers which level you're on until it's closed.

**Kid-proofing:** no timer, can't lose hearts, loops can't fail, up-mushrooms slow her sideways so she
lands on the high route, the first high platform is extra long, every hole is short enough for a
single jump, Kitty warns before holes, and the 🏠 button is always there.

**Ideas to grow into:** more themed levels (forest, candy land, night sky), a picture map to pick a level,
collectible acorns that unlock hats, a bubble shield, Kitty riding on Boing-Boing's head.

## 2. Dumpling's Ring Swim — underwater

| | |
|---|---|
| Control | **Hold anywhere = swim up.** Let go = gently sink (buoyant, floaty). |
| Movement | Dumpling stays on the left; the sea scrolls past. Nose tilts with movement. |
| Goal | Swim through golden rings (ding + sparkle). Every 10 → "Splash-tastic!" |
| Bonus | **Shrimp** snacks float by ("Yum, shrimp!"). |
| Baddies | Green **sea-snakes** (hiss) — always placed on the opposite side from the next ring, so there's a clear path. |
| Missing a ring | Nothing happens. Another one is coming. |

**Ideas:** jumping out of the water at the surface for a big splash + flip, bubble trails,
friendly fish schools, treasure chests, a "ring rainbow" bonus row.

## 3. Sushi-cat's Sushi Shop — catch & cook

| | |
|---|---|
| Control | **Slide finger = move Sushi-cat** left/right along the counter. |
| Goal | The recipe card shows 3 ingredients. Catch them on her head to fill the card → a sushi roll spins up + jingle. |
| Ingredients | rice, nori, **shrimp**, salmon, avocado, cucumber. They tumble with bouncy physics. |
| Shrimp | Her favorite — shrimp recipes are weighted ~3–4× more likely, and catching shrimp gets its own "Shrimp!" pop. |
| Wrong ingredient | Bounces off her head (fun, no penalty). |
| Baddies | **Spiders** drop down sometimes (skitter). Touching one = "Dizzy!" for 1 second. |
| Fairness | 65% of drops are something the recipe still needs. |

**Ideas:** a conveyor belt showing all rolls made today, customers (Boing-Boing, Kitty Cat, Dumpling)
who come to eat the rolls, a "Shrimp Party" bonus round where it rains shrimp, Matter.js stacking
where ingredients pile into a bowl.

## 4. Mani the Music Moose — falling-notes keyboard

| | |
|---|---|
| Pick a song | Big **picture cards**, one per song (bun, lamb, star, bell, sun) — no reading needed. Tapping one plays a peek of the tune, then it starts. Finished songs get a gold star; the next one gently pulses. The ♪ button next to 🏠 brings the cards back any time. |
| Control | **Tap a key** — six big rainbow keys (C D E F G A) along the bottom. Tapping anywhere in a lane counts. A S D F G H or 1–6 on a computer. |
| Play | Coloured notes fall down the lanes onto rings above the keys. Tap the matching colour as a note reaches its ring and it plays. |
| Never fail | If she isn't ready, the note **waits** on its ring, the key glows and the ring pulses; after a few seconds Mani says "This one!". The song moves at her pace. |
| Wrong key | Just plays that note (it's also a toy piano). Nothing is lost. |
| In time | Notes keep flowing with the song's real rhythm; every 5 in a row → "Groovy!" |
| End of song | Confetti, Boing-Boing & Kitty pop up to cheer, Mani **plays the whole song back** ("You played this!"), then the song cards come back. |
| Songs | Hot Cross Buns, Mary Had a Little Lamb, Twinkle Twinkle Little Star, Frère Jacques, Ode to Joy — all public domain. Written as note names in `SONGS` at the top of `MusicMooseScene.ts` (e.g. `"C C G G A A G2"`, `.5` = half beat). |

To add a song: add a line to `SONGS` with a title, notes, a card colour and an `icon` texture (draw one in `textures.ts`).

**Ideas:** animal-sound instrument modes (moo-piano!), a drum backing beat,
recording her own tune and playing it back, Mani's friends as a band.

---

## Audio

All sounds are synthesized (see `src/audio/sfx.ts`) so the game ships with zero audio files.

| Sound | When | Notes |
|---|---|---|
| `hiss()` | A snake appears / bumps you | **Required** for every snake. Soft, not scary. |
| `skitter()` | A spider appears / bumps you | **Required** for every spider. Quick tiny clicks. |
| `boing()` | Jump | Rising "boing". |
| `ding()` | Ring / heart | |
| `pop()` | Catch ingredient / eat shrimp | |
| `bonk()` | Bumped a baddie | Gentle. |
| `yay()` | Milestone, roll made | Little arpeggio. |
| `swish()` | Swim stroke | |
| `note(midi)` | Mani's keyboard | Soft bell-ish piano, real pitches. |
| `zoom()` | Boost pad | Rising buzz. |
| `whee()` | Loop-de-loop | Sliding whistle. |

Future: cheerful background music loop per game (with a mute toggle on the menu), and optionally
the parent recording the characters' voices ("Boing!", "Meow!") — see ART_AND_AUDIO.md.

## Accessibility & safety

- No text required to play; text is decoration + for grown-ups reading along.
- Avoid flashing faster than 3 Hz.
- Volume moderate by default; add a big mute button.
- Works offline once loaded (PWA service worker — roadmap).

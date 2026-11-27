# Game Design — Boing-Boing & Friends

## Vision

A cozy collection of tiny physics games starring a little girl's real stuffed animals.
She picks a friend on the menu and plays that friend's game for as long as she likes.
Everything bounces, wobbles and sparkles. Nothing punishes her.

**Design pillars**

1. **Toddler-proof controls** — one gesture per game (tap, hold, or slide).
2. **Never lose** — mistakes are a bump, not an ending.
3. **Juicy feedback** — every good action gets a sound + sparkle + bounce.
4. **Her friends, her world** — the characters should feel like *her* stuffies.
5. **Endless & gentle** — no levels to fail; difficulty ramps very slowly, if at all.

## Structure

```
Menu (pick a friend)
 ├── Boing-Boing's Bouncy Adventure  (with Kitty Cat)  — endless platformer
 ├── Dumpling's Ring Swim                               — underwater swimmer
 └── Sushi-cat's Sushi Shop                             — catch & cook
```

Planned later: a "Friends" sticker book (collect stickers from all games), and the
villains showing up as silly cameos everywhere.

---

## 1. Boing-Boing's Bouncy Adventure — endless platformer

| | |
|---|---|
| Control | **Tap anywhere = jump.** Tap again in the air = double jump. |
| Movement | Boing-Boing runs right on her own at a gentle speed. |
| Goal | Collect hearts. Every 15 hearts → celebration jingle + Kitty cheers. |
| Baddies | Green **Snakes** slither on the ground (hiss). Black **Spiders** dangle on threads (skitter). |
| Bumping a baddie | Small knock-back, flash, "Oopsie!" — no other penalty. |
| Falling in a gap | Kitty Cat catches her and pops her onto the next ground with a sparkle. |
| Kitty Cat | Follows close behind. When a baddie is coming, Kitty **warns** ("Snake! Jump!") and plays the baddie's sound so she hears it coming. About 1 in 3 times Kitty **shoos the baddie away** instead. |

**Level generation:** chunks of ground 520–900 px wide; gaps 0–140 px (always clearable with one jump);
the first chunks have no gaps or baddies. Optional floating one-way ledges with bonus hearts.

**Ideas to grow into:** springy mushrooms (big boing!), bubbles that float her up, day→sunset→night
backgrounds over time, collectible "acorns" that unlock hats for Boing-Boing, Kitty occasionally
riding on Boing-Boing's head.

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

Future: cheerful background music loop per game (with a mute toggle on the menu), and optionally
the parent recording the characters' voices ("Boing!", "Meow!") — see ART_AND_AUDIO.md.

## Accessibility & safety

- No text required to play; text is decoration + for grown-ups reading along.
- Avoid flashing faster than 3 Hz.
- Volume moderate by default; add a big mute button.
- Works offline once loaded (PWA service worker — roadmap).

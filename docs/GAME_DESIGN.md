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
 ├── Dumpling's Dive                                    — side-scrolling swim with paths
 ├── Sushi-cat's Sushi Shop                             — catch, then cook (trace dotted lines)
 ├── Mani the Music Moose's Keyboard                    — falling-notes music game
 ├── Floyd's Cave Paintings                             — paint, then spell what you painted
 ├── Taco's Dance Floor                                 — copy the dance (memory game)
 └── The Playroom                     (everyone!)       — pick friends up, toss them, watch them play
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

**10 levels.** Levels 1 (Meadow Hills) and 2 (Sunset Valley) are hand-built; levels 3–10 are
generated from building blocks — *hills*, *halfpipe* (boost dip), *rampGap* (ramp launch over a hole),
*loop*, *highRoute* (mushroom + platforms over rolling ground), *hops* (platforms over a hole),
*critters* (snake + spider), *fling* (tilted mushroom) — seeded by the level number, so each level is
always the same, and they keep adding blocks until they're **as long as levels 1–2** (`GEN_LENGTH`).
Backgrounds cycle: Meadow, Sunset, Forest, Candy Land, Snowy, Desert, Autumn, Starry Night.
"Level N!" with a row of 10 progress dots shows at the start; her level is remembered on the device.
Finishing a level → **trace a word** (see below) → the next level. After level 10: "All 10 levels!"
party, then back to level 1 (`LEVEL_COUNT` in `game/progress.ts`).

**Levels** are data (`LevelSpec`) at the top of `BoingBoingScene.ts`: ground pieces made of points
(smooth hills between them, or `'lin'` for a straight ramp), platforms, springs, boost pads, loops,
hearts, snakes and spiders, plus a colour theme. Currently: **Meadow Hills** and **Sunset Valley**.
Finishing one goes to the next; the game remembers which level you're on until it's closed.

**Kid-proofing:** no timer, can't lose hearts, loops can't fail, up-mushrooms slow her sideways so she
lands on the high route, the first high platform is extra long, every hole is short enough for a
single jump, Kitty warns before holes, and the 🏠 button is always there.

**Ideas to grow into:** more themed levels (forest, candy land, night sky), a picture map to pick a level,
collectible acorns that unlock hats, a bubble shield, Kitty riding on Boing-Boing's head.

## 2. Dumpling's Dive — side-scrolling swim with paths

| | |
|---|---|
| Control | **Hold anywhere = swim up.** Let go = gently sink (buoyant, floaty). Still the only control. |
| Movement | Dumpling stays on the left; hand-built seas scroll past (Gradius-style). Nose tilts with movement. |
| Paths | **Rock islands** split the water into upper and lower paths (Sunken Cave has a three-way split). **Caves** have rock ceilings. Each path has different goodies — rings up high, shrimp and corals down low. |
| Rocks | **Soft**: touching one just nudges her (a little squish) into the nearest open path. She can never get stuck or squished; every spot has at least ~110px of open water. |
| Coral blast | Touch the **sand** → she scoops a coral onto her snoot and, a moment later, **blows it forward**. It spins ahead and collects any rings and shrimp it flies through. (Corals regrow.) |
| Water ring | Swim up fast at the surface → leap out + flip. **After splashing down she blows a water ring** forward that collects rings and shrimp too. Some rings hang in the air, just for leaps. |
| Goal | Swim through golden rings (ding + sparkle); every 10 → "Splash-tastic!" At the end the sea glides to a stop at a **treasure chest**, which pops open, then the next level starts. |
| Bonus | **Shrimp** snacks ("Yum, shrimp!"). |
| Baddies | Green **sea-snakes** (hiss when they appear) bob in open water, never blocking the only way through. Bumping one = blink + nudge, nothing lost. |
| Missing a ring | Nothing happens. |

**10 levels.** Levels 1 (Coral Reef) and 2 (Sunken Cave) are hand-built; levels 3–10 are generated
from blocks — *wave* (wavy rings), *split* (rock: rings up top, shrimp below), *triple* (three paths),
*cave*, *dunes*, *leap* (rings in the air), *snake* — seeded by the level number, and as long as
levels 1–2 (`GEN_LENGTH`; about 45 seconds). Themes cycle: Tropical, Deep Blue, Kelp Forest,
Sunset Sea, Arctic, Glow Night. Opening the chest → **trace a word** → the next level; after level 10,
an "All 10 levels!" party and back to level 1.

**Levels** are data (`DiveLevel`) at the top of `DumplingScene.ts`: sand `floor` points, `caves` (rock
ceilings), `islands` (`[x, top, bottom]` points), ring trails (straight or wavy), shrimp and snakes, plus
a colour theme. Currently **Coral Reef** and **Sunken Cave**. Rules when editing: keep ≥110px of open
water at every x, and keep rings/shrimp before `goalX - 480` (the sea stops there).

**Ideas:** friendly fish schools, more levels (kelp forest, glowing night sea), corals that bop
sea-snakes away, a "ring rainbow" bonus row.

## 3. Sushi-cat's Sushi Shop — catch, then cook

Two phases per meal.

**1. Catch**

| | |
|---|---|
| Control | **Slide finger = move Sushi-cat** left/right along the counter. |
| Goal | The recipe card shows 3 ingredients. Catch them on her head to fill the card. |
| Ingredients | rice, nori, **shrimp**, salmon, avocado, cucumber. They tumble with bouncy physics. |
| Shrimp | Her favorite — shrimp recipes are weighted ~3–4× more likely, and catching shrimp gets its own "Shrimp!" pop. |
| Wrong ingredient | Bounces off her head (fun, no penalty). |
| Baddies | **Spiders** drop down sometimes (skitter). Touching one = "Dizzy!" for 1 second. |
| Fairness | 65% of drops are something the recipe still needs. |

**2. Cook** (Cooking Mama–style): the kitchen clears, a cutting board appears, and each step is a
**dotted line to trace with a finger** — a glowing star leads the way and the food changes *as she
drags*:

| Step | Line | What happens |
|---|---|---|
| Stir! | circle in the pot | water turns into fluffy rice, bubbles pop |
| Chop! | 2 lines down each filling (knife) | *chok!* — the food really splits into pieces |
| Spread! | zigzag across the nori (paddle) | the rice spreads along with her finger |
| Roll! | swipe up the mat | the mat rolls up into a log as she goes |
| Cut! | 3 lines down the log | it pops into 4 sushi slices |
| Shape! *(nigiri)* | circle round a rice ball | it pats into an oval, then two rice beds |
| On top! *(nigiri)* | line from the fish to the rice | both fish slices slide onto the rice |

**Rolls** (Shrimp Roll, Shrimp & Avocado, Salmon, Cucumber, Rainbow): Stir → Chop → Spread → Roll → Cut.
**Nigiri** (Shrimp Nigiri, Salmon Nigiri): Stir → Chop → Shape → On top.
**Pizza** (dough, tomato, cheese): Roll the dough (back and forth with a rolling pin) → Sauce (a spiral
from the middle out) → Cheese (zigzag sprinkle) → Bake (round the oven; it turns golden) → Cut (two lines).
**Fries & Nuggets** (potato, chicken, tomato): Chop the potato → Fry (wavy shake; fries turn golden) →
Nuggets (circle the chicken; it pops into nuggets) → Ketchup (a wavy squiggle).
**Mac & Cheese** (macaroni, cheese, milk): Boil (stir) → Grate (up and down; a cheese pile grows) →
Pour the milk (a line from the carton) → Stir (a spiral; it goes cheesy orange).

Sushi recipes drop sushi ingredients; the comfort-food ones drop dough, tomato, cheese, potato,
chicken, macaroni and milk. Pizza, Fries & Nuggets and Mac & Cheese are weighted as favourites.

**No failing:** wandering off the line just pauses (it follows the closest point within 90px, a bit
ahead of her progress); no timer; each line needs its own finger press; after 5s without progress a
ghost star zooms along to show the way ("Follow the star!"). Tunables at the top of `SushiCatScene.ts`.

The finished meal is shown off with its name, one piece goes on the **plate** (8 pieces → "Yum yum!"),
and it's back to catching with a new recipe.

**Ideas:** customers (Boing-Boing, Kitty Cat, Dumpling) who come to eat, a "Shrimp Party" bonus round
where it rains shrimp, frying tempura, decorating the plate.

## 4. Mani the Music Moose — falling-notes keyboard

| | |
|---|---|
| Pick a song | Big **picture cards**, one per song (bun, lamb, star, bell, sun) — no reading needed. Tapping one plays a peek of the tune, then it starts. Finished songs get a gold star; the next one gently pulses. The ♪ button next to 🏠 brings the cards back any time. |
| Control | **Tap a key** — eight big rainbow keys (C D E F G A B C, middle C to the C above) along the bottom. Tapping anywhere in a lane counts. A S D F G H J K or 1–8 on a computer. |
| Play | Coloured notes fall down the lanes onto rings above the keys. Tap the matching colour as a note reaches its ring and it plays. |
| Never fail | If she isn't ready, the note **waits** on its ring, the key glows and the ring pulses; after a few seconds Mani says "This one!". The song moves at her pace. |
| Wrong key | Just plays that note (it's also a toy piano). Nothing is lost. |
| In time | Notes keep flowing with the song's real rhythm; every 5 in a row → "Groovy!" |
| End of song | Confetti, Boing-Boing & Kitty pop up to cheer, Mani **plays the whole song back** ("You played this!"), then the song cards come back. |
| Songs | 12, all public domain, on a 4×3 grid of picture cards: Hot Cross Buns, Mary Had a Little Lamb, Twinkle Twinkle Little Star, Frère Jacques, London Bridge, Old MacDonald, Row Row Row Your Boat, Jingle Bells, Ode to Joy (Beethoven), Lullaby (Brahms), Morning Mood (Grieg), Minuet in G (Bach) — the classical ones simplified to fit eight keys. Written as note names in `SONGS` at the top of `MusicMooseScene.ts` (e.g. `"C C G G A A G2"`, `c` = high C, `.5` = half beat). |

To add a song: add a line to `SONGS` with a title, notes, a card colour and an `icon` texture (draw one in `textures.ts`).

**Ideas:** animal-sound instrument modes (moo-piano!), a drum backing beat,
recording her own tune and playing it back, Mani's friends as a band.

## 5. Floyd's Cave Paintings — paint, then spell what you painted

Floyd the pterodactyl makes cave paintings. Painting first; then she spells what she painted.
**No voices** — reading is taught by matching letter shapes.

**1. Pick one to paint** — three pictures (no words yet); tap one and Floyd flies to it.

**2. Paint** — the painting is a charcoal outline on a rock slab (see the table below).

**3. Spell it** — when she taps the green ✓ (or finishes paint-by-numbers), a card shows the picture
with its word:

| | |
|---|---|
| The card | A big picture (a tree) with its word underneath (**TREE**), and empty letter boxes. |
| Keyboard | 9 big letter keys in two staggered rows: the word's letters plus a few others, scrambled. |
| Typing | Tap the letters in order to fill the boxes. The **next letter to find glows orange and is underlined** in the word; typed letters turn green. Repeated letters (the two E's in TREE) use the same key twice. |
| Wrong key | A little wobble and the needed letter glows again. Nothing is lost. |
| Stuck | After 5s without a right letter, the right key gently pulses. |
| Word done | Boxes turn green and bounce, then it's back to the painting — and now its **word is written underneath it**. |

**Painting:**

| | |
|---|---|
| 🖌 Free paint | 9 colour pots; drag a finger to paint anywhere on the slab. |
| 123 Paint by numbers | Pots show big numbers. Tap an area with the matching number to fill it. Wrong number → that area's number pops up and the right pot bounces. Small areas forgive near misses. Finishing → celebration, then the spelling card. |
| ✓ Done | Spell what you painted (shown until it's spelled). |
| ◀ ▶ | Floyd flies between paintings. |
| Cards button | A new round of three pictures; their paintings are added further along the cave — nothing is erased. |

**Pictures** live in `PICTURES` at the top of `ArtScene.ts`: CAR, SUN, FISH, CAT, TREE, BOAT, STAR, HOUSE.
Each is a list of simple shapes (polygon/circle/ellipse/rect) in a 400×300 box with a number, plus
outline-only `deco` lines. Number labels are placed automatically on a visible part of each area.
To add a word: add a picture there (keep words short and in capitals).

**Ideas:** more words, lowercase letters, first-letter games ("Which one starts with C?"),
a gallery of saved paintings, Floyd's friends visiting the cave.

## 6. Taco's Dance Floor — copy the dance

A very simple matching game ("Simon says", with penguins). **Taco** (red scarf) dances; her penguin
**Peso** (blue neckerchief) copies him.

| | |
|---|---|
| Control | **Tap a picture button.** Four big buttons along the bottom, each showing Peso in a pose with its own colour and note: **Hooray** (flippers up, pink), **Wings** (flippers out, yellow), **Disco** (one flipper up, blue), **Squat** (green). |
| Taco's turn | He strikes his poses one at a time; each plays its note, flashes the floor in its colour, lights up its button, and **adds a picture tile of the pose to the strip at the top**. |
| Her turn | The strip **stays up**, so she just matches it: tap the buttons in the same order; Peso does each pose. The tile she's on glows; done tiles get a ✓. |
| Rounds | The dance starts with 1 move and grows by one each round, up to 4 (`MAX_STEPS`); after that each round is a fresh 4-move dance. |
| Wrong move | Peso wobbles ("Oops-a-daisy!"), Taco shows the right move again, and she carries on from the same spot. Nothing is lost. |
| Stuck | After 6s without a tap, the right button gently pulses. |
| Dance done | Both penguins dance a little party together; a star on the counter. |
| Freestyle! | After a 4-move dance Taco shouts **"Freestyle!"**: for 9 seconds (`FREESTYLE_MS`, a shrinking rainbow bar) whatever she taps, **both** penguins dance. Then Taco claps his flippers and they go back to matching. |

Tunables at the top of `DanceScene.ts`: `START_STEPS`, `MAX_STEPS`, `SHOW_HOLD_MS`, and
`LIGHT_BUTTONS_WHILE_SHOWING` (turn off to make it a real memory challenge — buttons don't light while Taco dances).

**Ideas:** more moves (spin, flap, waddle), Peso doing a solo dance she makes up herself, a "mirror"
mode, Boing-Boing and friends joining the dance party.

## 7. The Playroom — everyone together

No goals, no levels, nothing to win: a cosy room where all the friends hang out, and she can pick
anyone up and put them anywhere. The wide card on the menu.

| | |
|---|---|
| Pick up | **Press on a friend** (or the beach ball) and they wriggle in her fingers; drag them anywhere. |
| Place / toss | Let go to put them down (they drop onto whatever is below) and they **stay there for about 2 minutes** (`STAY_MS`) before playing again, or **flick** to toss them — they tumble, bounce, and bump into friends they hit ("Oopsie!", hearts). |
| Tap | A quick tap does their trick: Boing-Boing big-boings and spins, Kitty hops with hearts, Dumpling flips, Sushi-cat throws a snack to the nearest friend, Mani plays a chord, Floyd flies up, Taco & Peso twirl. |
| Furniture | **Chairs** (drop a friend on one → they sit at the table), **table** and **piano** tops (stand on them), **paddling pool** (splash, swim), **trampoline** (boing ×3, then hop off), **disco mat**. |
| Tap furniture | Piano: one note of Twinkle Twinkle per tap, keys light up, nearby friends bop. Disco mat: tiles flash, friends on it dance, Taco & Peso come over. Pool: splash (Dumpling leaps). Trampoline: boing (Boing-Boing comes to bounce). Table: a snack pops out for whoever's sitting there. |

Left alone, they play by themselves and with each other (weights in `PLANS`):

- **Boing-Boing** runs at friends and boings right over them (leapfrog); loves the trampoline.
- **Kitty Cat** follows Boing-Boing around; sits at the table; kicks the ball.
- **Sushi-cat** hands out snacks (cookies, pizza, sushi, cheese; Dumpling gets shrimp) — friends sitting at the table first. They munch with hearts.
- **Mani** goes to the toy piano and plays a tune (Twinkle, Mary, Hot Cross Buns, Ode to Joy).
- **Floyd** flies around, perches on the table or piano, and swoops down to **carry a friend** off — then drops them onto the trampoline, into the pool, onto a chair or the floor.
- **Taco & Peso** meet on the disco mat and **dance together** (hops, spins, wiggles, lights, music).
- **Dumpling** lives in the paddling pool, leaping and splashing; put her anywhere else and she flops back.
- Everyone wanders, kicks the beach ball, says hi to nearby friends, sits at the table now and then, and goes for a swim.

Speech bubbles are short and optional (no reading needed). Tunables at the top of `PlayroomScene.ts`
(gravity, throw speed, how long friends sit/swim, how often Floyd carries someone, how chatty they are).

**Ideas:** more toys (blocks to stack with Matter.js, a slide, a toy box), a bedtime mode with the
lights down, the baddies visiting as silly guests, stickers from the games decorating the walls.

## Between levels: Trace the word

After each level of Boing-Boing and Dumpling, a short word (CAT, SUN, MOM, STAR…; the level number
picks it — list in `src/game/letters.ts`) appears in big letters on the level's colours.

| | |
|---|---|
| Control | **Drag a finger along each stroke** of each letter, in order. |
| Guides | A soft "ghost" of every letter; the current stroke shows dots, a green ring where it starts, an arrow where it ends, and a glowing star to follow. Traced strokes become bright paint (a colour per letter). |
| Forgiving | Wandering off the line just pauses (it follows the closest point within 75px). Each stroke needs its own finger press. No timer, no voice. Stuck 5s → a ghost star shows the way. |
| Done | Sparkles, "Great writing!", the friend spins; tap the big ▶ (or wait a moment) for the next level. |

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
| `chop()` | Sushi-cat's knife | Wooden "chok!". |
| `blow()` | Dumpling blows a coral / water ring | Airy "puhh". |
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

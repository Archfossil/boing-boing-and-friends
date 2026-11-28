# Roadmap

Each phase is a GitHub **milestone**; each bullet is an **issue**. Work top to bottom.

## ✅ Phase 0 — Playable skeleton (done)
- Vite + Phaser + TypeScript project, landscape FIT scaling, PWA manifest
- Menu with three friends
- Boing-Boing endless platformer with Kitty Cat (warnings, shooing, rescues), snakes & spiders
- Dumpling ring swim with shrimp snacks and sea-snakes
- Sushi-cat ingredient catching with weighted shrimp recipes and dropping spiders
- Synthesized sounds incl. snake `hiss()` and spider `skitter()`
- Placeholder art drawn in code

## Phase 1 — Play it on her phone
- **Deploy to GitHub Pages** via the included workflow; verify on iPhone Safari + Android Chrome
- ✅ **Offline / Add to Home Screen**: hand-written `public/sw.js` (bump `VERSION` to bust caches), PNG icons 192/512 + apple-touch-icon
- ✅ **Fullscreen & orientation**: fullscreen + landscape lock on first tap on touch devices (`src/game/device.ts`)
- ✅ **Mute button** on the menu (big speaker icon, remembered in localStorage)
- **Phone playtest pass**: touch target sizes, safe areas/notches, performance on an older phone

## ✅ Phase 2 — Make it feel amazing (juice)
- ✅ Character animations: idle bob, blink, jump squash, happy spin (tweens or spritesheets)
- ✅ Boing-Boing: dust puffs on landing, springy mushroom pads, parallax layers
- ✅ Kitty Cat: walk/hop animation, celebrates with Boing-Boing at milestones, more lines
- ✅ Dumpling: surface splash & flip jump, bubble trail, rings with front/back halves (swim *through*)
- ✅ Sushi-cat: roll-making animation (rice spread → roll up → slice), plate of finished rolls
- ✅ Background music loops (CC0 or homemade), quiet by default — composed in code in `src/audio/music.ts`
- ✅ Menu: characters wave/react when tapped

## Phase 3 — Her real friends
- Replace placeholder art with art based on photos of the real stuffed animals (see ART_AND_AUDIO.md)
- Record voice lines ("Boing!", "Meow!", "Yum, shrimp!") and wire them in
- Optional: a "name the player" screen with picture-only choices

## Phase 4 — More to do
- Sticker book: earn stickers in each game, view them all in a "Friends" scrapbook (localStorage)
- ✅ Boing-Boing adventure: real ◀ ▶ + jump controls, hand-built levels with rolling hills & momentum,
  loop-de-loops, boost pads, springy & diagonal mushrooms, high/low routes, moving platforms,
  bop-the-baddie, goal balloon. Two levels: Meadow Hills, Sunset Valley
- Boing-Boing: more levels (forest → candy land → night sky); a level-select map with pictures
- ✅ Mani the Music Moose: falling-notes rainbow keyboard game with 5 songs; notes wait for her, playback after each song
- ✅ Mani: picture song-picker (gold stars for finished songs, ♪ button to switch songs)
- ✅ Floyd's Cave Paintings: picture + word flash cards she types on a scrambled-letter keyboard,
  then free painting and paint-by-numbers on cave-wall paintings
- ✅ Taco's Dance Floor: copy-the-dance memory game with Taco (red scarf) and Peso (blue neckerchief)
- Taco: more moves, a make-your-own-dance mode, friends joining the party
- ✅ 10 levels each for Boing-Boing and Dumpling, all as long as the hand-built ones (generated from
  building blocks, themes cycling, level remembered) with "trace the word" between levels
- ✅ Sushi-cat: Pizza, Fries & Nuggets, Mac & Cheese with their own cooking lines
- ✅ Music: 8 keys and 12 songs (incl. Brahms, Grieg, Bach, Beethoven)
- ✅ Paint: paint first, spell what you painted afterwards
- ✅ Dance: move strip to match, Freestyle! after 4-move dances
- ✅ The Playroom: all the friends together; pick up, place and toss them; table & chairs, toy piano,
  paddling pool, trampoline, disco mat and beach ball; friends play on their own (leapfrog, snacks,
  piano, carrying, dancing, swimming)
- Playroom: more toys (stacking blocks, a slide), bedtime mode, the baddies as silly guests
- Levels: more building blocks and themes; lowercase tracing later
- Floyd: more words, lowercase, first-letter sound games, a gallery of saved paintings
- Mani: more songs, a "free play" piano with animal sounds, real art for Mani
- ✅ Dumpling's Dive: hand-built scrolling levels with up/down rock paths and caves, sand coral-blast,
  water ring after flips, treasure chest at the end. Two levels: Coral Reef, Sunken Cave
- Dumpling: friendly fish schools, more levels, "ring rainbow" bonus
- ✅ Sushi-cat cooking phase: after catching, trace dotted lines to stir, chop, spread, roll and cut
  (rolls) or stir, chop, shape and top (nigiri)
- Sushi-cat: customers (Boing-Boing, Kitty, Dumpling) order rolls; "Shrimp Party" bonus where it rains shrimp
- Matter.js experiment for Sushi-cat: ingredients pile and wobble in a bowl
- Kitty Cat mini-game? (e.g. a gentle "help Kitty find Boing-Boing" hide & seek)

## Phase 5 — Grown-up corner (optional)
- Parent settings behind a "hold for 3 seconds" button: speed, baddie frequency, session timer reminder
- Ship as a native app wrapper (Capacitor) if the PWA isn't enough

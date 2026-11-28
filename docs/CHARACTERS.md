# Characters

These are a little girl's real stuffed animals. Keep them **cute, round, soft and friendly**.
Colors are defined in `src/game/characters.ts` (`COLORS`) — keep this table in sync.

## Heroes

### Boing-Boing 🦊 — the bouncy fox
- **Looks:** little, **pink**, very **round** fox. Pointy ears, small fluffy tail, cream/white muzzle, rosy cheeks.
- **Color:** pink `#ff8fc8`, muzzle `#fff4fa`
- **Personality:** brave, bouncy, always moving forward. Says "Boing!"
- **Game:** the speedy adventure platformer. Runs over hills, zooms round loops, bops snakes and spiders.

### Kitty Cat 🐱 — the best friend
- **Looks:** little **light-blue** cat, pale belly, pink nose, whiskers.
- **Color:** light blue `#a8d8ff`, belly `#eaf6ff`
- **Personality:** Boing-Boing's **best friend**. Kind, a bit cautious, helpful.
- **Role:** follows Boing-Boing on her adventures. Gives advice in speech bubbles
  ("Snake! Jump!"), cheers ("Yay, Boing-Boing!"), **shoos away** snakes and spiders sometimes,
  and **rescues** Boing-Boing when she falls. Never playable-only — always a companion.
- Lines live in `KITTY_LINES` in `src/game/characters.ts`. Keep them 1–4 short words.

### Dumpling 🐬 — the dolphin
- **Looks:** dolphin, **cyan on top, white on the bottom**. Friendly smile, little flippers.
- **Color:** cyan `#3fd6e0`, belly `#ffffff`
- **Personality:** playful, loves zooming through rings.
- **Game:** underwater ring swim.

### Sushi-cat 🍣 — the chef
- **Looks:** little **orange**, **tube-shaped** (long, cylindrical) cat with a **cream-colored belly**.
- **Color:** orange `#ff9a3c`, belly `#fff1d0`
- **Personality:** cheerful chef. **Loves shrimp** — shrimp shows up as much as possible.
- **Game:** catch falling ingredients and make sushi rolls.

### Mani the Music Moose 🫎 — the musician
- **Looks:** cuddly **brown** moose, big soft tan nose, cream **antlers**, little pink bow tie.
  *(Placeholder look — update to match the real stuffie.)*
- **Color:** brown `#9c6644`, nose `#d9a679`, antlers `#f2d7a7`
- **Personality:** cheerful and encouraging; bops his head to every note. Says "Groovy!", "Bravo!"
- **Game:** the falling-notes keyboard game. Lines live in `MANI_LINES` in `src/game/characters.ts`.

### Floyd 🦕 — the cave painter (pterodactyl)
- **Looks:** friendly **teal** pterodactyl, light wing membranes, peach belly, **orange crest**, long pale beak.
  *(Placeholder look — update to match the real stuffie.)*
- **Color:** teal `#4db6ac`, wings `#80cbc4`, belly `#ffe0b2`, crest `#ffa726`, beak `#ffcc80`
- **Personality:** gentle and encouraging; flies between his cave paintings. Says "Great spelling!", "Cave-tastic!"
- **Game:** Floyd's Cave Paintings (type the word, then paint). Lines in `FLOYD_LINES`.

### Taco 🐧 — the dancing penguin
- **Looks:** round penguin, dark slate back, white belly and face, orange beak and feet, **red scarf** with a striped tail.
  *(Placeholder look — update to match the real stuffie.)*
- **Color:** body `#37474f`, beak/feet `#ffa726`, scarf `#e53935`
- **Personality:** a showman — strikes a pose and says "Watch me!", "Groovy!", "Penguin power!"
- **Game:** Taco's Dance Floor (he dances first). Lines in `TACO_LINES`.

### Peso 🐧 — her penguin
- **Looks:** same round penguin, with a **blue neckerchief** (polka-dot bandana).
- **Color:** neckerchief `#1e88e5`
- **Game:** Taco's Dance Floor — Peso copies Taco's moves when she taps the pose buttons.

## Villains (silly, never scary)

### Snakes 🐍
- **Green** `#4caf50` with a light belly, googly eyes, little red tongue.
- **Always "hisssss"** (`hiss()`) when they show up or bump you.
- Appear in: Boing-Boing (patrolling the ground — jump on them to bop them away), Dumpling (sea-snakes).

### Spiders 🕷️
- **Black** `#222222`, big white cartoon eyes, 8 legs.
- **Always "skitter"** (`skitter()`) when they show up or bump you.
- Appear in: Boing-Boing (dangling on threads), Sushi-cat (dropping from above).

## Art direction

- Simple rounded shapes, thick soft outlines optional, flat colors, rosy cheeks on heroes.
- Faces always visible and smiling (even baddies look mischievous, not mean).
- Current art is **placeholder vector shapes drawn in code** (`src/game/textures.ts`).
  See `ART_AND_AUDIO.md` for how to replace it — ideally with art based on photos of the real stuffies.

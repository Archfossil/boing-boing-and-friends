# Boing-Boing & Friends 🦊🐱🐬🍣

A gentle, bouncy, physics-based phone game starring a little girl's favorite stuffed animals.
Made for a 5-year-old: one-finger controls, no losing, lots of sparkles.

| Friend | Game |
|---|---|
| **Boing-Boing** (pink round fox) + **Kitty Cat** (light-blue cat, her best friend) | Endless bouncy platformer — tap to jump; Kitty warns about and shoos away baddies |
| **Dumpling** (cyan & white dolphin) | Underwater — hold to swim up through rings, eat shrimp |
| **Sushi-cat** (orange tube cat, cream belly) | Catch falling ingredients to make sushi rolls (lots of shrimp!) |
| Villains: **Snakes** 🐍 (green, *hiss*) & **Spiders** 🕷️ (black, *skitter*) | Silly baddies to avoid |

## Play / develop

```bash
npm install
npm run dev      # open the "Network" URL on a phone on the same Wi-Fi
npm run build    # production build in dist/
```

Pushing to `main` deploys to GitHub Pages (Settings → Pages → Source: **GitHub Actions**).
On the phone: open the Pages URL → Share → **Add to Home Screen** for a full-screen app.

## For Claude Code

Start with [`CLAUDE.md`](CLAUDE.md), then [`docs/GAME_DESIGN.md`](docs/GAME_DESIGN.md),
[`docs/CHARACTERS.md`](docs/CHARACTERS.md), [`docs/ROADMAP.md`](docs/ROADMAP.md) and the GitHub Issues.

Tech: Phaser 3 + TypeScript + Vite. All art and sound are generated in code for now, so it runs with zero asset files.

# Fright Club: Bite Night

**Fright Club: Bite Night** is a 32-bit classic monster side-scroller with a built-in **Sprite Studio** pixel editor. Play as Vampire, Werewolf, or Swamp Thing, then edit the same indexed sprite art and hot-swap frames back into the live game.

**Live build:** [https://lively-yarrow-fb40.apps.grok.bot](https://lively-yarrow-fb40.apps.grok.bot)

## Local development

```bash
npm install
npm run dev
```

The Vite dev server listens on [http://localhost:4173](http://localhost:4173). Sprite Studio is also available at [http://localhost:4173/?studio=1](http://localhost:4173/?studio=1).

```bash
npm run build
```

`npm run build` typechecks with `tsc --noEmit`, then produces a production bundle in `dist/`. `npm start` is an alias for `npm run dev`.

## Codebase map

| Area | Location | Role |
| --- | --- | --- |
| Game engine | `src/main.ts`, `src/game.ts`, `src/level.ts`, `src/render.ts`, `src/input.ts`, `src/audio.ts`, `src/pixel.ts` | Boot, loop, physics, level, canvas rendering, input, and audio |
| Playable characters | `src/characters.ts` | Vampire (Crimson Bite), Werewolf (Claw Swipe), Swamp Thing (Water Spit) |
| Sprite Studio | `src/studio/studio.ts`, `src/studio/studio.css`, `studio/index.html` | Pixel editor UI; `/studio/` redirects to `?studio=1` |
| Sprite pipeline | `src/sprite/` | Indexed art, palettes, codec, pack store, cache, and 32-bit sheet hydration (`assets32.ts`) |
| 32-bit art | `public/assets/32bit/` | PNG sprite sheets and JSON atlases for players, enemies, tiles, projectiles, and parallax backgrounds |
| Branding | `public/assets/`, `assets/` | Wordmark, fangs badge, and related images |
| Shell | `index.html`, `css/style.css` | Title, character select, HUD, and touch controls |

The game renders a 640×360 logical viewport. After Start, **Choose Your Monster** picks Vampire, Werewolf, or Swamp Thing. Sprite Studio edits the same art as 32-color indexed frames; **Apply & Play** hot-swaps those frames into the live renderer.

## Controls

| Action | Keyboard | Touch |
| --- | --- | --- |
| Move | Arrow Left/Right or A/D | On-screen arrows |
| Jump | Space, W, or Arrow Up | JUMP |
| Attack | J, K, X, Z, or Shift | BITE / SWIPE / SPIT |
| Pause | Esc or P | PAUSE |
| Mute | M | SOUND |
| Restart | R | Try Again / Bite Again |
| Sprite Studio | Title button or STUDIO | STUDIO |

Tap jump for a short hop. Hold jump for a higher arc. Change Monster from pause, win, or game over to try another character.

## Goal

Run from the graveyard gate to the haunted flagpole and mansion crypt. Headbutt `?` blocks from below, leap pits, and attack or jump over hooded skeletons, bats, and gargoyles.

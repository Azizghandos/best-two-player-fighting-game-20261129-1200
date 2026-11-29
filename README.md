# Dusk Bridge Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Azizghandos/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/Azizghandos/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Ember, the Spark Striker, meets Tide, the Wave Warden on an old stone bridge
over the sea at dusk. Two fighters on one screen, health bars and meter,
jab / kick / projectile special / block / jump / dash, best-of-3 rounds with
a 60-second timer, hit-stop, hit sparks, screen shake, and a K.O. banner with
the round winner. Original characters, art and sound — everything is drawn
with Canvas 2D and synthesized with WebAudio; no downloaded assets, no
network requests.

## Play

```sh
node serve.ts          # then open http://localhost:8080
```

- **Player 1:** A/D move · W jump · S block · F jab · G kick · H special
- **Player 2:** ←/→ move · ↑ jump · ↓ block · K jab · L kick · . special
- Double-tap a move key to dash. 1 / 2 pick a mode on the menu, Enter starts,
  R rematches, M mutes, Esc returns to the menu. Click the menu buttons with
  the mouse. Specials cost 30 meter; meter builds when you land or take hits.
- One-player mode: Tide is driven by a simple CPU opponent.

## Files

- `game/index.html` — the page; `game/src/main.js` — match state machine and loop
- `game/src/config.js` — stage constants, fighter stats, seeded RNG
- `game/src/fighters.js` — fighters, combat resolution, projectiles, particles
- `game/src/ai.js` — the CPU opponent
- `game/src/render.js` — Canvas 2D drawing: stage, fighters, HUD, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesized WebAudio effects
- `game/src/shots.js` — deterministic screenshot scenes (`?shot=fight|special|block|ko`)
- `main.ts` — hands the entry in (copies game/ + screenshots/, writes dossier.json)
- `serve.ts` — local static server for play-testing
- `shots.json` — the four screenshots and the query that stages each one

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Screenshots are real renders of this game's own code, staged deterministically
through `?shot=` and captured in headless Chrome.

# EMBERHOLLOW

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Mochiku444/makefun-survival-game-emberhollow/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Mochiku444/makefun-survival-game-emberhollow/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Version 1.0.0.** An original survival game that plays offline in a
desktop browser from its own files — no build step, no network
request, every sprite drawn and every sound synthesized in code.

You are Wren, keeper of a pastel hollow. By day you gather; by night
the Glooms come out of the trees and the cold comes with them. Keep a
fire lit, keep your stomach full, and see how many nights the hollow
lets you keep.

## Play it

Run `node serve.ts` (Node.js 22.18 or later) and open
http://localhost:8080 — or serve the `game/` folder with any static
file server. Keyboard and mouse; a touch joystick and tappable panels
cover small screens.

## What is in the game

- **A living world** — a seeded procedural meadow (3,400 × 2,600)
  with swaying grass, flowers, a pond, and three harvestable
  resources: trees for wood, lavender rocks for stone, and berry
  bushes that regrow their fruit after picking. Chopped trees leave
  stumps; every node shows damage pips as you work it.
- **A full day/night cycle** — a 260-second cycle with morning,
  afternoon, a dusk that warns you, night, and dawn, shown on a
  sun/moon dial in the HUD. Darkness is real: the world dims, stars
  and a moon come out, and only light pushes back.
- **Health and hunger** — hunger drains steadily (faster at night)
  and an empty stomach drains health; berries restore both. At night
  the cold drains health away from any light, while standing by a
  fire with food in you slowly heals.
- **Gathering** — walk up and press E (or click): trees give wood,
  rocks give stone, bushes give berries, each with its own swing,
  particles, floating pickup text and synthesized sound (positional,
  through a stereo panner).
- **Building** — spend what you gathered on four structures from the
  build panel, placed with a live ghost preview and a light-radius
  ring: a **campfire** (warmth, healing, and a safe radius), a
  **torch** (a smaller light), a **wall** (physically blocks Glooms),
  and a **tent** (sleep beside a fire to skip the night — at a
  hunger cost).
- **A threat with rules** — Glooms spawn in the dark and hunt you,
  but they fear light: they stop at a fire's edge and only creep
  closer when you stray. Your stick swing has an arc, knockback and
  a swoosh; banished Glooms burst into motes. Dawn dissolves the
  rest. Each night spawns more than the last.
- **A score to chase** — nights survived, Glooms banished, things
  gathered and built, all on the game-over screen; restart deals a
  fresh hollow.
- **Craft details** — Low/Medium/High graphics presets that switch
  live without resetting the run, a clamped-delta-time loop with
  capped particles, a mute toggle, synthesized Web Audio throughout
  (no audio files), and a safe-area-aware HUD that never clips.

## Controls

- **WASD / arrows** move · **E** gather / sleep · **Space** swing
- **Click** a node to gather it, click ground to swing
- **Build panel** (right) arms a structure; click to place it,
  right-click or Esc to cancel
- **Q** eat a berry · **Esc / P** pause · **M** mute

## Screenshots

`screenshots/` holds four real renders of the game's own code, taken
by the automated browser run from staged scenes: a day of gathering
(1-day), an afternoon camp with the build ghost up (2-build), dusk
with the first Glooms stirring (3-dusk), and a night siege at the
fire's edge (4-night). Health and hunger readouts, the inventory
hotbar, something gathered and something built, and a threat on
screen — as the bounty asks.

## The make.fun entry

`main.ts` is the entry program. Run it with Node.js 22.18 or later
and it stages `game/` and `screenshots/` into the output directory
(`MAKEFUN_OUTPUT_DIR`, default `/output`) and writes a deterministic
`dossier.json` using the vendored kit builder in
`vendor/makefun-game.ts`, included unchanged. The game's source is
split by job under `game/src/` — config, random, audio, world,
entities, render, game, input, shots, main — so its outline reads
the way it plays.

## How it is verified

`scripts/capture.mjs` serves the game to Chromium and plays it —
title, SURVIVE, movement, a swing, pause and resume — failing on any
page error or network request, then captures the four screenshots
from the staged scenes listed in `shots.json`. The staged scenes are
a test-only `?shot=` route; ordinary play never sees them. See
QA-REPORT.md for the full results of the delivery run.

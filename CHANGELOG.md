# Changelog

## 1.1.0 — 2026-12-01 (desktop polish round, local only — not pushed)

- Gloom light-fear corrected: a Gloom now halts at the edge of ANY
  light. The 1.0.1 same-source creep let five night-1 Glooms walk
  through the keeper's own campfire light and kill him while he stood
  in it (recorded playthrough evidence in DESKTOP-POLISH-REPORT.md) —
  light is safety again, as the game promises.
- Build ghost spawns beside the keeper when a build is armed from the
  keyboard before the mouse has ever moved (was: world origin).
- HUD buttons give up keyboard focus after a click, so Enter can
  never re-press a button mid-game; quality select blurs on change.
- Screenshots re-captured from this build; new QA tooling:
  scripts/desktop-controls.mjs, scripts/perf.mjs,
  scripts/playthrough.mjs. Full evidence in DESKTOP-POLISH-REPORT.md.

## 1.0.1 — 2026-12-01 (bug-fix round, local only — not pushed)

- Touch building works: input rebuilt on Pointer Events — in build
  mode a finger drags the ghost and lifting it places the building
  (Campfire, Torch, Wall, Tent all verified with costs deducted).
- HUD no longer overflows at 320–412 px widths: the stats day row
  wraps, labels wrap, and the Build panel's quality select stays
  inside the panel.
- Toasts on touch devices rise clear of the Eat/Swing/Gather buttons.
- Gloom light-fear is per-source: a Gloom only creeps into the light
  of the fire the keeper is actually standing in.
- Regression suite scripts/regression.mjs (42 checks) and repro
  script scripts/repro.mjs added; full evidence in BUGFIX-REPORT.md.

## 1.0.0 — 2026-12-01

First release of EMBERHOLLOW, built for the make.fun "Make the best
survival game" bounty in a fresh session and repository created after
the competition opened.

- Seeded procedural meadow (3,400 × 2,600) with trees, lavender
  rocks, berry bushes, a pond, grass, flowers and pebbles; stumps
  remain where trees fall and bushes regrow their berries.
- Full day/night cycle (260 s) with morning, afternoon, dusk, night
  and dawn phases, a sun/moon HUD dial, stars and moonlight, and
  darkness that only firelight pushes back.
- Health and hunger simulation: hunger drain (faster at night),
  starvation, night cold away from light, fireside recovery, and
  berry eating.
- Gathering with swing timing, damage pips, particles and floating
  pickup text; three resources (wood, stone, berries) in a hotbar.
- Building with ghost preview and light-radius rings: campfire,
  torch, wall and tent — including sleeping at a tent to skip the
  night at a hunger cost.
- Gloom enemies that spawn at night, hunt the player, fear light,
  are blocked by walls, take knockback from the stick swing, and
  dissolve at dawn; difficulty grows each night.
- Score tracking (nights survived, Glooms banished, gathered, built)
  and a game-over screen with restart.
- Synthesized Web Audio soundscape with stereo panning and a mute
  toggle; no audio files.
- Low/Medium/High graphics presets switchable live, clamped delta
  time (including a negative-delta guard found in QA), capped
  particles, safe-area HUD, dynamic floating touch joystick.
- Automated Chromium QA (scripts/capture.mjs, 18 checks) that plays
  the game and captures the four review screenshots from staged
  scenes; a dawn-wrap robustness fix from the same QA round.
- Level 3 review polish before submission: the cover scene now
  stages a working camp (campfire, tent, torch) around the gathering
  keeper, the stats panel no longer wraps its day row at judging
  size, and meadow patches sit closer to the base tone.

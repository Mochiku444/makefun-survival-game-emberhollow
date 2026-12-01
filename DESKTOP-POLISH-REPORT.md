# EMBERHOLLOW — Desktop Polish, Gameplay Refinement & Final QA

Date: 2026-12-01. Baseline: commit `382b64b` (bug-fix round) on `main` of
`Mochiku444/makefun-survival-game-emberhollow`. All work local; nothing
pushed, published, or submitted in this round.

## 1. Baseline and single-file status

- Repo `Mochiku444/makefun-survival-game-emberhollow`, branch `main`,
  HEAD `382b64be7854db7058480293ed996988d873958e` (remote identical).
- `emberhollow.html` in `Mochiku444/uploads` is a derivative single-file
  inline built FROM the `382b64b` sources (fix markers present, MD5
  matches the locally built copy). It is a download artifact for the
  user, NOT the submission version; the submission source is this repo.

## 2. Desktop issues found

### DEFECT (balance/fairness, playthrough-proven) — Glooms walked through the keeper's own firelight and killed him on night 1
- Evidence: organic-style playthrough v2 (real input events only, no
  state writes). Keeper stood at fireD=30 from his campfire, `lit=true`
  the entire time, HP 100 at t=140 (phase 0.60). From t=143: repeated
  "HP DROP" lines with gloomD=0–30 — five Glooms inside the light, in
  contact — HP 100 → dead at t≈153. Banished 4 by swinging; still died.
- Root cause: `EH.stepGloom` let a Gloom creep at 0.35× speed into any
  light whose source also lit the keeper ("same-source creep", kept by
  the bug-fix round to preserve challenge). That contradicts the file's
  own header ("they will not cross a fire's edge"), the build toast
  ("its light will hold the Glooms back") and the touch toast ("back to
  the light!"). Light is the game's core promise of safety; the creep
  made a prepared keeper's campfire fail its one job, and five night-1
  Glooms at 9 dmg/0.8 s each in contact is unavoidable damage for a
  stationary defender.
- Fix: lit ground ahead now means a full halt, whichever fire lights
  it (`speedScale = EH.lightAt(...) > 0 ? 0 : 1`). `lightSourceAt`
  removed. The bug-fix round's cross-source requirement still holds
  (a Gloom at Torch B halts whether the keeper is at Campfire A, at
  Torch B, or in the dark — all three regression cases expect 0 now).
- After-evidence: playthrough v3, same bot, same plan — night 1 HP
  stayed 100 from t=140 to dawn (5 Glooms held at the boundary);
  day 2 tent built; night 2 slept (trace signature: one-step time skip
  t=390 phase 0.56 → t=479 phase 0.90, hunger −30 sleep cost); reached
  day 3, nights=2, HP 100, 0 page errors in 7 minutes of play.

### Polish (desktop UX) — build ghost spawned at the world origin for keyboard players
- Arming a build with Digit1–4 before the mouse ever moved left
  `pointerWorld` at (0,0): the ghost sat in the world's top-left
  corner, off screen. Fix: `EH.Input.pointerSeen` tracks the first real
  pointer move/press; `armBuild` starts the ghost beside the keeper
  (player + 56, +36) until then. Verified: ghost 67px from the keeper.

### Polish (desktop focus hygiene) — clicked HUD buttons kept keyboard focus
- After any mouse click on a HUD button, Enter would re-press that
  button while the player meant to play (Space was already safe: the
  input handler's preventDefault blocks spacebar activation —
  measured, not assumed). Fix: buttons blur after click; the quality
  select blurs on change. Verified: focus returns to BODY after a
  click; Enter no longer re-presses mute.

### Audited, deliberately NOT changed
- Hunger economy: full-cycle drain ≈169 points vs berries (3 per pick,
  +26 each, 58 bushes, 45 s regrow) — sustainable at ~2–3 picks per
  cycle; playthrough ate 12 berries over two cycles incl. one sleep,
  never starved. No bottleneck found.
- Cold (2.6 HP/s unlit at night) and Gloom contact (9 per 0.8 s) are
  severe but telegraphed (dusk toast, phase label, "Dusk — get to a
  fire") and fully answered by preparation. Player speed 235 vs Gloom
  ~100–136: escape is always possible. No numeric changes.
- HUD DOM writes per frame, veil gradient cost: measured ~60 FPS at
  all three desktop resolutions under software rendering; no change.

## 3. Changes implemented

- `game/src/entities.js` — Gloom light-fear: full halt at any lit
  ground ahead; `lightSourceAt` removed; design comment records the
  playthrough evidence and the reversal of the earlier creep decision.
- `game/src/input.js` — `pointerSeen` flag (mouse move/press, build
  touch press).
- `game/src/game.js` — `armBuild` seeds the ghost beside the keeper
  when the pointer has never been seen.
- `game/src/main.js` — clicked buttons blur; quality select blurs on
  change (focus returns to the game).
- `scripts/regression.mjs` — same-source Gloom case now expects a full
  halt (was: creep preserved), with the reason recorded inline.
- `scripts/desktop-controls.mjs`, `scripts/perf.mjs`,
  `scripts/playthrough.mjs` — new QA tooling (this round's tests).
- `screenshots/` — re-captured from the polished build (18/18 QA).
- `CHANGELOG.md` — 1.1.0 entry. This report.

## 4. Test results (all executed 2026-12-01, this build)

- Regression suite: **42/42 PASS** (incl. updated Gloom cases, touch
  building, HUD at 320–412px widths, staged scenes, zero errors).
- Screenshot QA (capture.mjs): **18/18 PASS**; 4 shots 1280×800, sizes
  50,542–55,731 B class, all within the sealed gate limits.
- Desktop control audit: **27/27 PASS** at 1280×720, 1366×768,
  1920×1080 — WASD/arrows, blur-clears-keys, Esc/P pause-resume,
  quality switch preserves state, ghost spawn fix, button blur fix,
  one click = one campfire at exact cost, zero page errors.
- Performance (night scene, SwiftShader software rendering):
  1280×720 **60.1 FPS**, 1366×768 **59.7 FPS**, 1920×1080 **58.8 FPS**;
  0 console errors, 0 warnings; 11 requests at load, **0 after load**
  (fully offline during play).
- Grader simulation: two `main.ts` runs byte-identical; dossier
  351,780 B (limit 1.5 MiB).
- Organic-style playthrough v3 (real inputs only; state read only to
  decide inputs): day 1 gather → campfire → night 1 survived at HP 100
  → day 2 tent → night 2 slept → day 3 reached. **This is a scripted
  policy bot, not a human**; no physical-device test was performed in
  this round (the user previously verified the touch build on his own
  phone for the bug-fix build).

## 5. Limitations

- FPS measured under Chromium SwiftShader (software GL) in this VM;
  a real desktop GPU is expected to be at least as fast, but that is
  an expectation, not a measurement.
- The playthrough bot plays competently but tirelessly; a first-time
  human's night 1 will be tighter. The fairness defect it proved,
  however, was positional (lit, stationary, still died), not skill.
- Transcript bundle on file covers the build session up to its export;
  if this polish commit is ever submitted, the bundle must be
  re-exported so the polish turns are included (pre-submit step).

## 6. Kit check on this commit (addendum, same day)

The bundle WAS re-exported with the polish turns included
(`transcripts-polish.tar.gz`, 660,177 B, sha256
a1aff48b49ad89773a85fe0c20cf50a4b2fbb4807921d580ad8f892879dbc52d;
23 Muse usage rows attached). Kit check (level-80 kit) on this
commit with that bundle: **13 passed, 0 failed, 7 skipped, 5 checked
at submission** — identical clean profile to the baseline commit.
Of the at-submission five: repo public ✓, owner.json in commit ✓,
repo created after opening ✓, duplicate snapshot differs ✓;
commit_in_repo resolves only when this commit is pushed, which
awaits the user's explicit approval. Sealed-gate rows verified
mechanically: game/ 11 files / 70,444 B / index.html 11,043 B / no
symlinks; screenshots 4 × 1280×800 at 50,542–55,676 B; dossier
351,780 B, two runs byte-identical; vendor/makefun-game.ts sha256
identical to the kit's copy.

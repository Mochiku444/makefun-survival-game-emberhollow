# EMBERHOLLOW — Targeted Bug-Fix Report (2026-12-01)

Baseline preserved: commit `e7fbbe61b13c85b526c6d112ad090d163a24ead2`
(the published build). All fixes are in a follow-up local commit.
Nothing was pushed, published, or submitted in this round.

Test environment labels (per KB QA Evidence Standards): everything
below is **automated browser testing** in Chromium (Playwright) with
**touch-event emulation** where stated. No physical-device testing
was performed. Audio remains structurally verified only.

## Bug 1 — Touch building was impossible (highest priority)

- **Original behavior (reproduced, scripts/repro.mjs R1):** in the
  staged build scene (campfire armed, inventory stocked), an emulated
  touch tap on open ground placed nothing: structures stayed at 4,
  build mode stayed armed, and `EH.Input.pointerWorld` never moved
  from its staged value — the ghost sat wherever the mouse had last
  been, unreachable by finger.
- **Root cause (source inspection, game/src/input.js):** the touch
  handlers only spawned the joystick for left-half touches and called
  `preventDefault()` on `touchstart`, which suppresses the synthesized
  `mousedown` — the ONLY event that updated `pointerWorld` and called
  `placeBuild()`. No code path led from a touch to placement.
- **Fix:** input rebuilt on Pointer Events. One path now serves mouse
  and touch: `pointermove` updates `pointerWorld` (mouse hover, or
  the build finger's drag); `pointerdown` handles mouse clicks exactly
  as before (gather/swing/place, right-click cancels) and, for touch,
  either claims the finger for the joystick (left half, not building)
  or for building (build mode armed): the ghost follows the finger and
  **lifting the finger places the building**; `pointercancel` never
  places. `preventDefault()` on non-mouse `pointerdown` plus pointer
  capture prevents duplicate placement from synthesized mouse events.
  The arm-build toast now says "tap or click the ground".
- **After (repro R1):** the same tap placed the campfire (4 → 5
  structures), `pointerWorld` updated to the tap point, build mode
  cleared. Regression suite: ghost tracked the finger mid-drag
  (ghost == pointerWorld within 2 px); touch placed Campfire, Torch,
  Wall and Tent, each with the exact cost deducted; an invalid
  placement (on top of a campfire) was refused with the "Can't build
  there" toast and no charge.

## Bug 2 — HUD overflow at narrow widths

- **Original behavior (repro R2, 320×568, longest real labels
  "Day 12 · Afternoon" / "🌙 12 · 👻 99" / 3-digit inventory):** the
  stats panel measured 147 px wide with 227 px of content — the
  night label spilled 82 px outside the panel (its right edge at
  x=239 vs the panel's 157). Separately observed in evidence frames:
  the Build panel's quality `<select>` overflowed the panel's right
  edge at 390×844 and 320×568.
- **Root cause:** `#dayLabel`/`#nightLabel` were `nowrap` inside a
  fixed `min(282px,46vw)` panel with no wrap path; `#sysRow` children
  had no `min-width:0`, so the select's min-content width forced it
  out of the panel.
- **Fix (game/index.html CSS only):** at ≤480 px the stats panel uses
  `min(196px,50vw)`, the day row wraps, labels may wrap, the dial
  shrinks to 26 px, bar labels size to content, and the controls hint
  may wrap; `#sysRow > *` gets `min-width:0` and the select ellipsizes.
- **After (repro R2):** content 156 px inside a 160 px panel, night
  label inside the panel, no panel collision, no document overflow.
  Regression suite re-measures all four sizes (320×568, 360×800,
  390×844, 412×915) with stressed labels and 3-digit inventory: no
  overflow, no collision, at every size.

## Bug 3 — Toast covered the touch action buttons

- **Original behavior (repro R3, 360×800, coarse pointer):** the long
  dawn toast overlapped the Eat and Swing buttons by 1,392 px² and
  1,152 px² respectively.
- **Root cause:** the toast sat at `bottom:86px` (centered, up to
  88vw wide) while the touch buttons occupy bottom 52–110 px on the
  right — the rectangles intersect on phone widths.
- **Fix:** on coarse pointers the toast rises to `bottom:126px`
  (clear of the buttons' 110 px top edge) and may use 92vw; long
  messages also get `overflow-wrap:break-word`.
- **After (repro R3 + regression at all four sizes):** overlap area 0
  everywhere; the toast stays fully visible (evidence frame
  qa-evidence/toast-360x800.jpg).

## Bug 4 — Glooms treated all light as one global safe state

- **Original behavior (repro R4, function-level in the real build):**
  keeper standing in Campfire A's light (r=150) at (1000,1000); a
  Gloom just outside Torch B's light (r=80) at (1400,1000), one 1 s
  step: it advanced 41.3 px and ended INSIDE B's circle — a fire it
  should fear, opened to it only because the keeper was lit somewhere
  else entirely.
- **Root cause (game/src/entities.js):** `stepGloom` computed
  `keeperLit = lightAt(player) > 0` — a global boolean over ALL
  sources — and let the Gloom creep into ANY light ahead of it
  whenever that boolean was true.
- **Fix:** new `EH.lightSourceAt(structures, x, y)` returns the single
  structure whose light covers a point most strongly. The Gloom now
  creeps (0.35×) only when the keeper stands in the SAME source's
  light as the ground ahead of it; otherwise it holds (0×). Player
  warmth/healing/sleep rules (`lightAt` for the keeper himself) are
  unchanged — any fire still warms the keeper standing in it.
- **After (repro R4 + regression):** keeper-in-A / Gloom-at-B: moved
  0. Keeper sharing the Gloom's own light: still creeps 41.3 px in
  the same step (the siege pressure is preserved, not weakened).
  Keeper in the dark beyond B: held, 0.

## Regression results (all executed this round)

- `scripts/regression.mjs` — **42/42 PASS** (Chromium, touch
  emulation): keyboard movement/gather/swing, Esc pause + resume,
  touch joystick move/release-no-stick, ghost tracking, touch
  placement ×4 with exact cost deductions, invalid-placement refusal,
  HUD + toast at 320×568 / 360×800 / 390×844 / 412×915, three Gloom
  light cases, staged day/night scenes, desktop 1366×768 and
  1920×1080 layouts, and zero console errors / zero post-load network
  requests in every session.
- `scripts/capture.mjs` — the original QA suite: **18/18 PASS** on
  the fixed build; the four judged screenshots were re-captured from
  it (same scenes, same 1280×800 gate compliance).
- Grader simulation: `main.ts` output byte-identical across two runs
  (deterministic), dossier 352,363 B (caps: 1.5 MiB).
- `scripts/repro.mjs` — all four original failures now report fixed.

## Changed files

- `game/src/input.js` — Pointer Events rebuild (Bug 1).
- `game/src/entities.js` — `lightSourceAt` + per-source fear (Bug 4).
- `game/src/game.js` — arm-build toast wording mentions tap (Bug 1).
- `game/index.html` — HUD wrap layout, sysRow min-width, toast
  coarse-pointer lift, title hint wording (Bugs 2–3).
- `screenshots/*.jpg` — re-captured from the fixed build.
- `scripts/repro.mjs`, `scripts/regression.mjs`,
  `scripts/evidence.mjs`, `qa-evidence/*.jpg`, this report,
  `CHANGELOG.md`, `QA-REPORT.md` — evidence and records.

## Remaining limitations

- No physical-device test: all touch evidence is Chromium emulation.
- No organic full-night playthrough was added in this round (the
  staged scenes + function-level Gloom cases are labeled as such).
- The grader simulation ran on Node v24.22.1, not the Node 22
  runtime the bounty grades with (unchanged from the baseline QA).
- Audio remains structurally verified, not listened to.

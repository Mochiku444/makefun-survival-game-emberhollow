# EMBERHOLLOW — QA report (delivery run, 2026-12-01)

Evidence classes follow the honest-evidence rule: automated browser
tests are automated, not organic play; Chromium emulation is not a
physical device; audio was verified structurally (code + error-free
execution), never listened to.

## Automated browser QA — scripts/capture.mjs: 18/18 PASS

Environment: Playwright Chromium (chromium-1255) on Linux, viewport
1280×800, game served locally over HTTP.

Live play run:
- PASS title screen shows EMBERHOLLOW
- PASS SURVIVE starts the run and shows the HUD
- PASS keyboard movement moves Wren (x 1700 → 1818 holding D)
- PASS Space swings the stick
- PASS E interacts without error
- PASS Esc pauses; PASS Resume unpauses
- PASS HUD shows health, hunger and day/phase
- PASS no network requests during play (offline)
- PASS zero console/page errors in live play

Night scene run (?shot=night):
- PASS 6 live Glooms on screen; PASS Glooms move (they hunt)
- PASS phase is night (0.73); PASS zero page errors

Screenshots (1280×800 JPEG, from the game's staged scenes):
- PASS 1-day.jpg 50,099 B · PASS 2-build.jpg ~56 KB
- PASS 3-dusk.jpg ~51 KB · PASS 4-night.jpg ~52 KB
- All ≤ 256 KiB, long side 1280, short side 800 — inside the gate.

Bugs found by this QA and fixed before delivery:
1. Negative first-frame delta (rAF timestamp predating the boot
   clock) made the day counter wrap spuriously — fixed by clamping
   delta to [0, 0.05] and requiring a genuine phase wrap
   (prev > 0.9 → next < 0.2) for the dawn counter.
2. A staged-scene helper re-grabbed already-placed nodes — fixed
   with a moved-set.
3. The first staged gather felled its tree instead of wounding it —
   fixed the scene's hit count.
4. At 360 px wide the inventory panel overlapped the build panel —
   fixed with a narrow-screen CSS rule; re-measured: no overlap.
5. Level 3 review fixes: the stats panel's day row wrapped at
   judging size (fixed: wider panel, no-wrap labels — verified in
   the re-captured screenshots), the cover scene was re-staged as a
   working camp (campfire, tent and torch around the gathering
   keeper), and meadow patches were softened toward the base tone.
   Full QA re-run after the fixes: 18/18 PASS again.

## Responsive checks (bounding boxes measured in Chromium)

- 360×800 portrait: stats, inventory and build panels all inside
  the viewport, no overlap after fix 4, 0 errors.
- 1920×1080 desktop: all panels inside the viewport, 0 errors.
- 1280×800 desktop: the QA/screenshot size, 0 errors.

## Grader simulation (program/v1 constraints)

- `MAKEFUN_OUTPUT_DIR=<dir> node main.ts` on Node v24.22.1:
  completes in ~0.22 s (budget 10 s), no network, writes game/,
  screenshots/ and dossier.json (348,945 B ≤ 1.5 MiB).
- Run twice into two directories: `diff -r` reports the outputs
  byte-for-byte identical (deterministic).
- game/ tree: 11 files, ~84 KB (caps: 993 entries, 48 MiB);
  game/index.html 10,293 B (cap 1 MiB).

## Not tested / limitations

- No physical-device testing (desktop Chromium only, plus mobile
  viewport emulation at 360×800).
- Audio not listened to; verified by construction and by error-free
  execution with the AudioContext created on user gesture.
- No organic full-run completion (surviving a whole night unaided)
  was performed; survival systems were exercised through the live
  automated run and the staged night scene, and the simulation rules
  (hunger/cold/heal rates) are readable in game/src/config.js.

## Bug-fix round addendum (2026-12-01)

Four targeted defects were reproduced, fixed, and regression-tested
(full record: BUGFIX-REPORT.md): touch building (Pointer Events
rebuild), HUD overflow at narrow widths, toast/touch-button overlap,
and per-source Gloom light-fear. scripts/regression.mjs: 42/42 PASS;
scripts/capture.mjs re-run: 18/18 PASS; repro script confirms all
four original failures fixed. All touch evidence is Chromium
emulation, not a physical device.

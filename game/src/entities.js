// EMBERHOLLOW — the keeper and the Glooms.
// Wren keeps the hollow. Glooms come out of the trees at night, hunt
// the keeper, and fear light: they will not cross a fire's edge.
'use strict';
window.EH = window.EH || {};

EH.makePlayer = function makePlayer(x, y) {
  return {
    x, y, radius: EH.CONFIG.playerRadius,
    faceX: 1, faceY: 0,          // last movement direction (aim of a swing)
    walkCycle: 0,
    health: 100, hunger: 100,
    swingAt: -9,                 // clock time of the last swing
    hurtAt: -9,
    dead: false,
  };
};

EH.makeGloom = function makeGloom(x, y, rng) {
  return {
    x, y, radius: 17,
    health: EH.CONFIG.gloomHealth,
    speed: EH.CONFIG.gloomSpeed * EH.randRange(rng, 0.85, 1.15),
    wobble: rng() * Math.PI * 2,
    touchAt: -9,
    knockX: 0, knockY: 0,
    dissolving: 0,               // >0 while dawn melts it away
  };
};

// The strongest light covering a point: the radius of the nearest lit
// structure's glow the point sits inside, or 0 in open dark.
EH.lightAt = function lightAt(structures, x, y) {
  let best = 0;
  for (const s of structures) {
    const def = EH.STRUCTURES[s.kind];
    if (!def.light) continue;
    const d = Math.hypot(s.x - x, s.y - y);
    if (d < def.light) best = Math.max(best, def.light - d);
  }
  return best;
};

// Move a Gloom for one step. It steers for the keeper, slides along
// walls, and halts at the edge of any light it fears. (An earlier
// build let a Gloom creep at 0.35x into the very light the keeper
// stood in; a recorded playthrough — keeper at fireD=30, lit the
// whole time — died on night 1 in about ten seconds to five Glooms
// that walked through the campfire's circle. That broke the game's
// own promise, "its light will hold the Glooms back", so the creep
// is gone: lit ground ahead means a full halt, whichever fire it is.)
EH.stepGloom = function stepGloom(gloom, player, structures, dt, time) {
  if (gloom.dissolving > 0) { gloom.dissolving += dt; return; }
  const dx = player.x - gloom.x, dy = player.y - gloom.y;
  const dist = Math.hypot(dx, dy) || 1;
  const wob = Math.sin(time * 2.1 + gloom.wobble) * 0.35;
  let mx = (dx / dist) * Math.cos(wob) - (dy / dist) * Math.sin(wob);
  let my = (dx / dist) * Math.sin(wob) + (dy / dist) * Math.cos(wob);

  // Fear of light: sample the ground just ahead. If any fire lights
  // it, the Gloom holds at the edge — light is safety, as promised.
  const aheadX = gloom.x + mx * 30, aheadY = gloom.y + my * 30;
  const speedScale = EH.lightAt(structures, aheadX, aheadY) > 0 ? 0 : 1;

  let nx = gloom.x + (mx * gloom.speed * speedScale + gloom.knockX) * dt;
  let ny = gloom.y + (my * gloom.speed * speedScale + gloom.knockY) * dt;
  gloom.knockX *= Math.pow(0.001, dt); gloom.knockY *= Math.pow(0.001, dt);

  // Walls (and lit structures' posts) push Glooms out bodily.
  for (const s of structures) {
    if (!EH.STRUCTURES[s.kind].blocks) continue;
    const d = Math.hypot(nx - s.x, ny - s.y);
    const min = gloom.radius + s.radius;
    if (d > 0 && d < min) { nx = s.x + (nx - s.x) / d * min; ny = s.y + (ny - s.y) / d * min; }
  }
  gloom.x = Math.max(20, Math.min(EH.CONFIG.worldWidth - 20, nx));
  gloom.y = Math.max(20, Math.min(EH.CONFIG.worldHeight - 20, ny));
};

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

// The single structure whose light covers a point most strongly, or
// null in open dark. Light is per-source: a keeper lit by campfire A
// gains no claim on torch B's circle.
EH.lightSourceAt = function lightSourceAt(structures, x, y) {
  let best = null, bestMargin = 0;
  for (const s of structures) {
    const def = EH.STRUCTURES[s.kind];
    if (!def.light) continue;
    const margin = def.light - Math.hypot(s.x - x, s.y - y);
    if (margin > bestMargin) { bestMargin = margin; best = s; }
  }
  return best;
};

// Move a Gloom for one step. It steers for the keeper, slides along
// walls, and halts at the edge of any light it fears — unless the
// keeper stands in that same light, in which case it creeps halfway.
EH.stepGloom = function stepGloom(gloom, player, structures, dt, time) {
  if (gloom.dissolving > 0) { gloom.dissolving += dt; return; }
  const dx = player.x - gloom.x, dy = player.y - gloom.y;
  const dist = Math.hypot(dx, dy) || 1;
  const wob = Math.sin(time * 2.1 + gloom.wobble) * 0.35;
  let mx = (dx / dist) * Math.cos(wob) - (dy / dist) * Math.sin(wob);
  let my = (dx / dist) * Math.sin(wob) + (dy / dist) * Math.cos(wob);

  // Fear of light, per source: sample the ground just ahead and find
  // WHICH fire lights it. A Gloom refuses to enter that fire's circle
  // unless the keeper stands in that same fire's light — being lit by
  // a different fire across the hollow grants no passage.
  const aheadX = gloom.x + mx * 30, aheadY = gloom.y + my * 30;
  const aheadSource = EH.lightSourceAt(structures, aheadX, aheadY);
  let speedScale = 1;
  if (aheadSource) {
    const keeperSource = EH.lightSourceAt(structures, player.x, player.y);
    speedScale = keeperSource === aheadSource ? 0.35 : 0;
  }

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

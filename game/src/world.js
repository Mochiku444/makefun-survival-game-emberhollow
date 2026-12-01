// EMBERHOLLOW — the hollow itself: a seeded procedural meadow with a
// pond, and the three harvestable resources of the survival loop.
'use strict';
window.EH = window.EH || {};

// A resource node. Trees and rocks are worked down hit by hit and show
// damage pips; berry bushes lose their fruit and regrow it over time.
EH.makeNode = function makeNode(kind, x, y, rng) {
  const hits = kind === 'tree' ? 3 : kind === 'rock' ? 4 : 1;
  return {
    kind, x, y,
    radius: kind === 'tree' ? 17 : kind === 'rock' ? 20 : 16,
    hitsLeft: hits, hitsMax: hits,
    hasFruit: kind === 'bush',
    regrowAt: 0,
    sway: rng() * Math.PI * 2,
    scale: EH.randRange(rng, 0.85, 1.2),
    gone: false,
  };
};

// Grow a whole world from a seed. The keeper's clearing sits near the
// centre; the pond anchors the south-east; nodes scatter everywhere
// else with a minimum spacing so the meadow never clumps into walls.
EH.generateWorld = function generateWorld(seed) {
  const cfg = EH.CONFIG;
  const rng = EH.makeRng(seed);
  const pond = { x: cfg.worldWidth * 0.68, y: cfg.worldHeight * 0.66, rx: 300, ry: 185 };
  const nodes = [];
  const clearOfPond = (x, y, pad) =>
    ((x - pond.x) / (pond.rx + pad)) ** 2 + ((y - pond.y) / (pond.ry + pad)) ** 2 > 1;
  const clearOfSpawn = (x, y, pad) => Math.hypot(x - cfg.worldWidth / 2, y - cfg.worldHeight / 2) > pad;
  const spaced = (x, y, pad) => nodes.every((n) => Math.hypot(n.x - x, n.y - y) > pad);

  const scatter = (kind, count, pad) => {
    let placed = 0, guard = 0;
    while (placed < count && guard++ < count * 60) {
      const x = EH.randRange(rng, 70, cfg.worldWidth - 70);
      const y = EH.randRange(rng, 70, cfg.worldHeight - 70);
      if (!clearOfPond(x, y, 26) || !clearOfSpawn(x, y, 130) || !spaced(x, y, pad)) continue;
      nodes.push(EH.makeNode(kind, x, y, rng));
      placed++;
    }
  };
  scatter('tree', 120, 64);
  scatter('rock', 52, 84);
  scatter('bush', 58, 74);

  // Pure decoration: grass tufts, flowers and pebbles, denser than the
  // nodes but drawn cheaply and never interactive.
  const decor = [];
  for (let i = 0; i < 900; i++) {
    const x = rng() * cfg.worldWidth, y = rng() * cfg.worldHeight;
    if (!clearOfPond(x, y, -6)) continue;
    decor.push({
      x, y,
      kind: rng() < 0.62 ? 'grass' : rng() < 0.6 ? 'flower' : 'pebble',
      sway: rng() * Math.PI * 2,
      tone: rng(),
    });
  }
  return { seed, pond, nodes, decor, rng };
};

// What a node yields when a hit lands / when it falls.
EH.nodeYield = function nodeYield(node) {
  if (node.kind === 'tree') return { resource: 'wood', perHit: 1, onFell: 2 };
  if (node.kind === 'rock') return { resource: 'stone', perHit: 1, onFell: 1 };
  return { resource: 'berry', perHit: 3, onFell: 0 };
};

// Structures the keeper can build. `light` is the radius of safety a
// burning structure pushes into the night; walls block Glooms bodily.
EH.STRUCTURES = {
  campfire: { label: 'Campfire', light: EH.CONFIG.lightRadius.campfire, blocks: false },
  torch:    { label: 'Torch',    light: EH.CONFIG.lightRadius.torch,    blocks: false },
  wall:     { label: 'Wall',     light: 0,                              blocks: true },
  tent:     { label: 'Tent',     light: 0,                              blocks: false },
};

EH.makeStructure = function makeStructure(kind, x, y) {
  return { kind, x, y, radius: kind === 'wall' ? 20 : 16, flicker: Math.random() * Math.PI * 2 };
};

// Is a point inside the pond's ellipse? The keeper wades around it.
EH.inPond = function inPond(world, x, y, pad = 0) {
  const p = world.pond;
  return ((x - p.x) / (p.rx - pad)) ** 2 + ((y - p.y) / (p.ry - pad)) ** 2 < 1;
};

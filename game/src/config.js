// EMBERHOLLOW — tuning and palette.
// Every number the survival simulation runs on lives here, so the
// balance of the hollow can be read (and judged) at a glance.
'use strict';
window.EH = window.EH || {};

EH.CONFIG = {
  worldWidth: 3400,
  worldHeight: 2600,
  dayLengthSeconds: 260,          // one full dawn-to-dawn cycle
  startPhase: 0.06,               // a fresh run begins just after dawn
  playerSpeed: 235,               // px per second
  playerRadius: 15,
  reach: 74,                      // gathering / interaction distance
  hungerDrainDay: 100 / 150,      // hunger points per second by day
  hungerDrainNight: 100 / 105,    // ... and faster at night
  starveHealthDrain: 3.4,         // health per second at zero hunger
  coldHealthDrain: 2.6,           // health per second in night cold, away from light
  firesideHeal: 2.2,              // health per second by a fire, fed
  berryHunger: 26,
  berryHealth: 6,
  swingCooldown: 0.34,
  swingArcDegrees: 105,
  swingRange: 62,
  gloomSpeed: 118,
  gloomTouchDamage: 9,
  gloomHealth: 3,                 // stick hits to banish a Gloom
  firstNightGlooms: 5,
  extraGloomsPerNight: 3,
  particleCap: { low: 90, medium: 200, high: 340 },
  costs: {
    campfire: { wood: 5, stone: 2 },
    torch:    { wood: 2, stone: 0 },
    wall:     { wood: 3, stone: 1 },
    tent:     { wood: 6, stone: 0 },
  },
  lightRadius: { campfire: 178, torch: 104, player: 0 },
};

// The hollow's own pastel palette — cream, peach, sage and dusty pink
// over warm brown, with lavender stone as the cool complement. Ember
// orange appears only as firelight, where it genuinely belongs.
EH.PALETTE = {
  cream: '#FFF1D6',
  peach: '#F6D1BD',
  sage: '#C8D5B9',
  sageDeep: '#9DB38C',
  dustyPink: '#E8C2C8',
  warmBrown: '#806B5A',
  bark: '#6E5847',
  lavender: '#C9BCE0',
  lavenderDeep: '#8E7FB8',
  butter: '#F5E8AE',
  berryRed: '#D96C7B',
  gloom: '#3A3348',
  gloomEye: '#E8C2C8',
  fireCore: '#FFD98A',
  fireEdge: '#F0915C',
  pond: '#B9DCE8',
  pondDeep: '#8FBFD4',
  nightVeil: '#232038',
};

// EMBERHOLLOW — deterministic seeded randomness.
// A run's hollow is grown from one seed, so a screenshot scene and a
// player's retry of the same seed always meet the same meadow.
'use strict';
window.EH = window.EH || {};

// mulberry32: a small, fast, seedable PRNG with good distribution.
EH.makeRng = function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6D2B79F5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

EH.randRange = function randRange(rng, min, max) {
  return min + rng() * (max - min);
};

EH.randInt = function randInt(rng, min, max) {
  return Math.floor(EH.randRange(rng, min, max + 1));
};

EH.pick = function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
};

// The seed for a normal run comes from the clock; a ?seed= in the URL
// (used by the screenshot scenes) pins it so renders are repeatable.
EH.seedFromUrl = function seedFromUrl(fallback) {
  const raw = new URLSearchParams(location.search).get('seed');
  const parsed = raw === null ? NaN : Number.parseInt(raw, 10);
  return Number.isFinite(parsed) ? parsed : fallback;
};

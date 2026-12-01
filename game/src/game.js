// EMBERHOLLOW — the game itself: state, the survival simulation,
// gathering, building, combat, and the day/night loop that binds them.
'use strict';
window.EH = window.EH || {};

EH.Game = {
  state: null,
  keys: new Set(),
  pointer: { x: 0, y: 0, down: false },
  quality: 'high',
  started: false,
  over: false,
  paused: false,

  // — state —
  newRun(seed) {
    const cfg = EH.CONFIG;
    const world = EH.generateWorld(seed);
    const rng = EH.makeRng(seed ^ 0x9E3779B9);
    const blobs = [];
    for (let i = 0; i < 26; i++) {
      blobs.push({
        x: rng() * cfg.worldWidth, y: rng() * cfg.worldHeight,
        rx: EH.randRange(rng, 180, 420), ry: EH.randRange(rng, 120, 300), rot: rng() * 3,
      });
    }
    this.state = {
      world, seed,
      player: EH.makePlayer(cfg.worldWidth / 2, cfg.worldHeight / 2),
      structures: [], glooms: [], particles: [], floaters: [],
      inventory: { wood: 0, stone: 0, berry: 0 },
      time: 0, phase: cfg.startPhase, day: 1,
      nightsSurvived: 0, gathered: 0, built: 0, banished: 0,
      gloomTimer: 0, announcedPhase: 'Morning',
      buildMode: null, ghost: null,
      meadowBlobs: blobs,
      quality: this.quality,
      message: '', messageAt: -9,
    };
    this.over = false;
    this.started = true;
    return this.state;
  },

  say(text) {
    const S = this.state;
    S.message = text; S.messageAt = S.time;
    const el = document.getElementById('toast');
    if (el) { el.textContent = text; el.classList.add('show'); }
  },

  // — survival simulation —
  update(dt) {
    const S = this.state, cfg = EH.CONFIG, p = S.player;
    if (!this.started || this.over || this.paused) return;
    S.time += dt;
    const prevPhase = S.phase;
    S.phase = (cfg.startPhase + S.time / cfg.dayLengthSeconds) % 1;
    if (prevPhase > 0.9 && S.phase < 0.2) { // genuinely wrapped past dawn
      S.day++; S.nightsSurvived++;
      EH.Audio.dawn();
      this.say(`Dawn of day ${S.day} — you kept the hollow another night`);
    }
    const phaseName = EH.phaseName(S.phase);
    if (phaseName !== S.announcedPhase) {
      S.announcedPhase = phaseName;
      if (S.phase >= 0.42 && S.phase < 0.58) { EH.Audio.dusk(); this.say('Dusk — the Glooms will come. Get a fire lit'); }
    }
    const isNight = S.phase >= 0.58 && S.phase < 0.9;

    this.updatePlayer(dt);
    this.updateNeeds(dt, isNight);
    this.updateNodes(dt);
    this.updateGlooms(dt, isNight);
    this.updateParticles(dt);
    this.updateGhost();
    if (p.health <= 0 && !p.dead) this.gameOver();
  },

  updatePlayer(dt) {
    const S = this.state, p = S.player, cfg = EH.CONFIG;
    let mx = 0, my = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) my -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) my += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) mx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) mx += 1;
    if (EH.Input.touch.active) { mx += EH.Input.touch.dx; my += EH.Input.touch.dy; }
    const len = Math.hypot(mx, my);
    if (len > 0.01) {
      mx /= Math.max(1, len); my /= Math.max(1, len);
      p.faceX = mx; p.faceY = my;
      p.walkCycle += dt * 11;
      const nx = p.x + mx * cfg.playerSpeed * dt;
      const ny = p.y + my * cfg.playerSpeed * dt;
      if (!EH.inPond(S.world, nx, p.y, 6)) p.x = nx;
      if (!EH.inPond(S.world, p.x, ny, 6)) p.y = ny;
      p.x = Math.max(24, Math.min(cfg.worldWidth - 24, p.x));
      p.y = Math.max(24, Math.min(cfg.worldHeight - 24, p.y));
    }
  },

  updateNeeds(dt, isNight) {
    const S = this.state, p = S.player, cfg = EH.CONFIG;
    p.hunger = Math.max(0, p.hunger - (isNight ? cfg.hungerDrainNight : cfg.hungerDrainDay) * dt);
    const lit = EH.lightAt(S.structures, p.x, p.y) > 0;
    if (p.hunger <= 0) p.health -= cfg.starveHealthDrain * dt;
    if (isNight && !lit) p.health -= cfg.coldHealthDrain * dt;
    if (lit && p.hunger > 25 && p.health > 0) p.health = Math.min(100, p.health + cfg.firesideHeal * dt);
    p.health = Math.max(0, p.health);
  },

  updateNodes(dt) {
    const S = this.state;
    for (const n of S.world.nodes) {
      if (n.kind === 'bush' && !n.hasFruit && S.time > n.regrowAt) n.hasFruit = true;
    }
    void dt;
  },

  updateGlooms(dt, isNight) {
    const S = this.state, cfg = EH.CONFIG, p = S.player;
    if (isNight) {
      S.gloomTimer -= dt;
      const want = cfg.firstNightGlooms + (S.day - 1) * cfg.extraGloomsPerNight;
      if (S.gloomTimer <= 0 && S.glooms.length < want) {
        S.gloomTimer = 1.6;
        const a = Math.random() * Math.PI * 2, d = EH.randRange(Math.random, 420, 560);
        const gx = Math.max(30, Math.min(cfg.worldWidth - 30, p.x + Math.cos(a) * d));
        const gy = Math.max(30, Math.min(cfg.worldHeight - 30, p.y + Math.sin(a) * d));
        if (!EH.inPond(S.world, gx, gy)) S.glooms.push(EH.makeGloom(gx, gy, Math.random));
      }
    } else if (S.phase >= 0.9 || S.phase < 0.42) {
      for (const g of S.glooms) if (g.dissolving === 0) g.dissolving = 0.001;
    }
    for (let i = S.glooms.length - 1; i >= 0; i--) {
      const g = S.glooms[i];
      EH.stepGloom(g, p, S.structures, dt, S.time);
      if (g.dissolving > 0.8) { S.glooms.splice(i, 1); continue; }
      if (g.dissolving === 0 && Math.hypot(g.x - p.x, g.y - p.y) < g.radius + p.radius + 2 && S.time - g.touchAt > 0.8) {
        g.touchAt = S.time;
        p.health -= EH.CONFIG.gloomTouchDamage;
        p.hurtAt = S.time;
        EH.Audio.hurt();
        this.say('A Gloom got its cold hands on you — back to the light!');
      }
    }
  },

  updateParticles(dt) {
    const S = this.state;
    for (let i = S.particles.length - 1; i >= 0; i--) {
      const p = S.particles[i];
      p.life -= dt;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 130 * dt;
      if (p.life <= 0) S.particles.splice(i, 1);
    }
    for (let i = S.floaters.length - 1; i >= 0; i--) {
      const f = S.floaters[i];
      f.life -= dt; f.y -= 26 * dt;
      if (f.life <= 0) S.floaters.splice(i, 1);
    }
  },

  burst(x, y, color, count, spread = 90) {
    const S = this.state;
    const cap = EH.CONFIG.particleCap[S.quality];
    for (let i = 0; i < count && S.particles.length < cap; i++) {
      const a = Math.random() * Math.PI * 2, v = EH.randRange(Math.random, 20, spread);
      S.particles.push({
        x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40,
        size: EH.randRange(Math.random, 2, 4.4), color,
        life: EH.randRange(Math.random, 0.35, 0.7), lifeMax: 0.7,
      });
    }
  },

  floater(x, y, text) {
    this.state.floaters.push({ x, y: y - 26, text, life: 1.15, lifeMax: 1.15 });
  },

  panOf(x) {
    const S = this.state;
    return Math.max(-1, Math.min(1, (x - S.player.x) / 320));
  },

  // — actions —
  nearestNode() {
    const S = this.state, p = S.player;
    let best = null, bestD = EH.CONFIG.reach;
    for (const n of S.world.nodes) {
      if (n.gone || n.kind === 'stump') continue;
      if (n.kind === 'bush' && !n.hasFruit) continue;
      const d = Math.hypot(n.x - p.x, n.y - p.y);
      if (d < bestD) { best = n; bestD = d; }
    }
    return best;
  },

  interact() {
    const S = this.state, p = S.player;
    // Sleeping beats gathering: beside a tent with a fire lit, E rests.
    const tent = S.structures.find((s) => s.kind === 'tent' && Math.hypot(s.x - p.x, s.y - p.y) < 64);
    if (tent && EH.lightAt(S.structures, p.x, p.y) > 0 && S.phase >= 0.58 && S.phase < 0.9) {
      this.sleep();
      return;
    }
    const node = this.nearestNode();
    if (node) this.gather(node);
    else this.swing();
  },

  gather(node) {
    const S = this.state, p = S.player;
    p.faceX = node.x - p.x; p.faceY = node.y - p.y;
    const l = Math.hypot(p.faceX, p.faceY) || 1; p.faceX /= l; p.faceY /= l;
    p.swingAt = S.time;
    const y = EH.nodeYield(node);
    const pan = this.panOf(node.x);
    if (node.kind === 'bush') {
      node.hasFruit = false;
      node.regrowAt = S.time + 45;
      S.inventory.berry += y.perHit;
      S.gathered += y.perHit;
      this.floater(node.x, node.y - 14, `+${y.perHit} berries`);
      this.burst(node.x, node.y - 10, '#D96C7B', 7);
      EH.Audio.pick(pan);
      return;
    }
    node.hitsLeft--;
    S.inventory[y.resource] += y.perHit;
    S.gathered += y.perHit;
    this.floater(node.x, node.y - 20, `+1 ${y.resource}`);
    this.burst(node.x, node.y - 8, node.kind === 'tree' ? '#8FAE7E' : '#C9BCE0', 6);
    EH.Audio.chop(pan);
    if (node.hitsLeft <= 0) {
      node.gone = true;
      S.inventory[y.resource] += y.onFell;
      S.gathered += y.onFell;
      this.floater(node.x, node.y - 34, `+${y.onFell} ${y.resource} — felled!`);
      this.burst(node.x, node.y - 12, node.kind === 'tree' ? '#A5C292' : '#8E7FB8', 16, 130);
      EH.Audio.crack(pan);
      if (node.kind === 'tree') { // a stump stays behind
        S.world.nodes.push({ kind: 'stump', x: node.x, y: node.y, radius: 10, hitsLeft: 0, hitsMax: 0, hasFruit: false, regrowAt: 0, sway: 0, scale: 1, gone: false });
      }
    }
  },

  swing() {
    const S = this.state, p = S.player, cfg = EH.CONFIG;
    if (S.time - p.swingAt < cfg.swingCooldown) return;
    p.swingAt = S.time;
    EH.Audio.swing(0);
    const aim = Math.atan2(p.faceY, p.faceX);
    for (let i = S.glooms.length - 1; i >= 0; i--) {
      const g = S.glooms[i];
      const d = Math.hypot(g.x - p.x, g.y - p.y);
      if (d > cfg.swingRange + g.radius) continue;
      let da = Math.atan2(g.y - p.y, g.x - p.x) - aim;
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      if (Math.abs(da) > (cfg.swingArcDegrees / 2) * Math.PI / 180) continue;
      g.health--;
      g.knockX = Math.cos(aim) * 260; g.knockY = Math.sin(aim) * 260;
      this.burst(g.x, g.y - 8, '#3A3348', 8);
      EH.Audio.hit(this.panOf(g.x));
      if (g.health <= 0) {
        S.glooms.splice(i, 1);
        S.banished++;
        this.burst(g.x, g.y - 8, '#E8C2C8', 18, 120);
        this.floater(g.x, g.y - 24, 'Gloom banished!');
        EH.Audio.banish(this.panOf(g.x));
      }
    }
  },

  eatBerry() {
    const S = this.state, p = S.player;
    if (S.inventory.berry <= 0) { this.say('No berries — gather from a bush first'); return; }
    S.inventory.berry--;
    p.hunger = Math.min(100, p.hunger + EH.CONFIG.berryHunger);
    p.health = Math.min(100, p.health + EH.CONFIG.berryHealth);
    EH.Audio.eat();
    this.floater(p.x, p.y - 30, 'Yum — +hunger');
  },

  sleep() {
    const S = this.state, p = S.player;
    // Resting until dawn: the night passes, hunger pays for it, and the
    // Glooms melt with the dark. Only possible sheltered by firelight.
    const fractionLeft = 0.9 - S.phase;
    S.time += fractionLeft * EH.CONFIG.dayLengthSeconds;
    S.phase = 0.9;
    p.hunger = Math.max(5, p.hunger - 30);
    S.glooms.length = 0;
    this.say('You sleep by the fire… dawn comes, thinner but safe');
  },

  // — building —
  canAfford(kind) {
    const cost = EH.CONFIG.costs[kind], inv = this.state.inventory;
    return inv.wood >= cost.wood && inv.stone >= cost.stone;
  },

  costText(kind) {
    const c = EH.CONFIG.costs[kind];
    const parts = [];
    if (c.wood) parts.push(`${c.wood} wood`);
    if (c.stone) parts.push(`${c.stone} stone`);
    return parts.join(' + ');
  },

  armBuild(kind) {
    const S = this.state;
    if (!this.canAfford(kind)) {
      this.say(`${EH.STRUCTURES[kind].label} needs ${this.costText(kind)} — gather more first`);
      return;
    }
    S.buildMode = kind;
    // Armed from the keyboard before the pointer has ever moved: the
    // ghost would sit at the world origin, far off screen. Start it
    // beside the keeper instead; the first real pointer move takes over.
    if (!EH.Input.pointerSeen) {
      EH.Input.pointerWorld = { x: S.player.x + 56, y: S.player.y + 36 };
    }
    EH.Audio.click();
    this.say(`Placing ${EH.STRUCTURES[kind].label} — tap or click the ground to place it`);
  },

  updateGhost() {
    const S = this.state;
    if (!S.buildMode) { S.ghost = null; return; }
    const w = EH.Input.pointerWorld;
    S.ghost = { kind: S.buildMode, x: w.x, y: w.y, ok: this.placementOk(w.x, w.y) };
  },

  placementOk(x, y) {
    const S = this.state;
    if (EH.inPond(S.world, x, y, -4)) return false;
    for (const s of S.structures) if (Math.hypot(s.x - x, s.y - y) < 40) return false;
    for (const n of S.world.nodes) if (!n.gone && Math.hypot(n.x - x, n.y - y) < 30) return false;
    return true;
  },

  placeBuild() {
    const S = this.state;
    if (!S.ghost || !S.ghost.ok) { this.say('Can\'t build there'); return; }
    const kind = S.buildMode, cost = EH.CONFIG.costs[kind];
    const placedX = S.ghost.x, placedY = S.ghost.y;
    S.inventory.wood -= cost.wood;
    S.inventory.stone -= cost.stone;
    S.structures.push(EH.makeStructure(kind, placedX, placedY));
    S.built++;
    S.buildMode = null; S.ghost = null;
    EH.Audio.build();
    this.floater(placedX, placedY - 26, `${EH.STRUCTURES[kind].label} built`);
    this.say(`${EH.STRUCTURES[kind].label} built — ${kind === 'campfire' || kind === 'torch' ? 'its light will hold the Glooms back' : kind === 'tent' ? 'sleep here beside a fire to skip the night' : 'Glooms cannot pass it'}`);
  },

  gameOver() {
    const S = this.state;
    S.player.dead = true;
    this.over = true;
    const el = document.getElementById('gameover');
    document.getElementById('finalStats').innerHTML =
      `Nights survived <b>${S.nightsSurvived}</b> · Glooms banished <b>${S.banished}</b><br>` +
      `Gathered <b>${S.gathered}</b> · Built <b>${S.built}</b> · Days reached <b>${S.day}</b>`;
    el.classList.add('show');
  },
};

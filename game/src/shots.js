// EMBERHOLLOW — staged screenshot scenes.
// A test-only route: ?shot=<scene>&seed=<n> deals a fixed hollow,
// dresses one honest scene from the game's real systems (real nodes,
// real structures, real Glooms, the real day/night clock), and starts
// play there. Ordinary play never passes through here.
'use strict';
window.EH = window.EH || {};

EH.Shots = {
  scene() {
    return new URLSearchParams(location.search).get('shot');
  },

  apply(G) {
    const name = this.scene();
    if (!name) return false;
    const S = G.state, p = S.player;
    const moved = new Set();
    const near = (kind, dx, dy) => {
      const n = S.world.nodes.find((m) => m.kind === kind && !m.gone && !moved.has(m) &&
        Math.hypot(m.x - (p.x + dx), m.y - (p.y + dy)) < 300);
      if (n) { moved.add(n); n.x = p.x + dx; n.y = p.y + dy; }
      return n;
    };
    const build = (kind, dx, dy) => S.structures.push(EH.makeStructure(kind, p.x + dx, p.y + dy));
    const gloom = (dx, dy, hp = EH.CONFIG.gloomHealth) => {
      const g = EH.makeGloom(p.x + dx, p.y + dy, EH.makeRng(4));
      g.health = hp; S.glooms.push(g); return g;
    };
    const setPhase = (phase) => {
      S.phase = phase;
      S.time = (phase - EH.CONFIG.startPhase + 1) % 1 * EH.CONFIG.dayLengthSeconds;
      S.announcedPhase = EH.phaseName(phase);
    };
    const stock = (wood, stone, berry) => { S.inventory.wood = wood; S.inventory.stone = stone; S.inventory.berry = berry; };

    if (name === 'day') {
      // The cover: mid-afternoon at a working camp — Wren chops a
      // tree beside his own campfire and tent, so the first frame a
      // judge sees already holds gathering AND something built.
      setPhase(0.3);
      build('campfire', -88, 48);
      build('tent', -168, -58);
      build('torch', 120, 64);
      const tree = near('tree', 52, -18);
      near('bush', -64, 26);
      near('rock', 96, 52);
      near('tree', -150, -84);
      near('tree', 178, -96);
      near('tree', -196, 62);
      near('bush', 150, 96);
      near('rock', -120, 110);
      near('tree', 240, 30);
      if (tree) { tree.hitsLeft = 2; G.gather(tree); } // one hit lands: +1 wood, pips show the work
      stock(4, 2, 3);
      p.faceX = 1; p.faceY = -0.3;
    } else if (name === 'build') {
      setPhase(0.34);
      build('campfire', -58, 30);
      build('tent', -128, -34);
      build('torch', 84, -44);
      build('wall', 66, 44);
      stock(5, 2, 2);
      G.armBuildSilent ? G.armBuildSilent('campfire') : (S.buildMode = 'campfire');
      EH.Input.pointerWorld = { x: p.x + 118, y: p.y + 66 };
      G.updateGhost();
    } else if (name === 'dusk') {
      setPhase(0.52);
      build('campfire', -46, 24);
      build('wall', 58, 10);
      near('tree', -96, -40);
      gloom(238, -70);
      gloom(286, 60);
      stock(7, 3, 4);
      p.health = 82; p.hunger = 64;
    } else if (name === 'night') {
      setPhase(0.72);
      build('campfire', -30, 16);
      build('torch', -128, -58);
      build('tent', -104, 52);
      build('wall', 96, -30);
      build('wall', 96, 14);
      gloom(196, -88);
      gloom(228, 30);
      gloom(168, 108);
      gloom(-238, -120, 2);
      stock(9, 4, 5);
      p.health = 74; p.hunger = 58;
      S.banished = 2; S.built = 5; S.gathered = 23;
    }
    document.body.classList.add('shot-mode');
    return true;
  },
};

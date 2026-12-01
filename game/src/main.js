// EMBERHOLLOW — bootstrap: canvas, camera, the clamped-delta loop,
// HUD wiring, and the title / pause / game-over screens.
'use strict';
window.EH = window.EH || {};

(function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const G = EH.Game;
  const view = {
    w: 0, h: 0, camX: 0, camY: 0,
    inside(x, y, pad) {
      return x > this.camX - pad && x < this.camX + this.w + pad &&
             y > this.camY - pad && y < this.camY + this.h + pad;
    },
  };

  // Graphics presets: switchable live, never resetting the run. Only
  // resolution scale and particle caps change — hitboxes never do.
  const pixelCap = { low: 1, medium: 1.5, high: 2 };
  function applyQuality(q) {
    G.quality = q;
    if (G.state) G.state.quality = q;
    resize();
  }
  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, pixelCap[G.quality]);
    view.w = Math.floor(innerWidth); view.h = Math.floor(innerHeight);
    canvas.width = Math.floor(view.w * dpr);
    canvas.height = Math.floor(view.h * dpr);
    canvas.style.width = view.w + 'px';
    canvas.style.height = view.h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 60));

  // — screens & buttons —
  const $ = (id) => document.getElementById(id);
  function startRun() {
    EH.Audio.ensure();
    EH.Audio.click();
    G.newRun(EH.seedFromUrl((Date.now() % 2147483647) || 7));
    $('title').classList.remove('show');
    $('gameover').classList.remove('show');
    $('hud').classList.add('show');
    G.say('Gather wood, stone and berries before dusk — then keep a fire lit');
  }
  $('startBtn').addEventListener('click', startRun);
  $('againBtn').addEventListener('click', startRun);
  $('resumeBtn').addEventListener('click', () => togglePause(false));
  $('pauseBtn').addEventListener('click', () => togglePause(true));
  $('muteBtn').addEventListener('click', () => {
    EH.Audio.ensure();
    $('muteBtn').textContent = EH.Audio.toggleMute() ? '🔇 Sound off' : '🔊 Sound on';
  });
  $('qualitySel').addEventListener('change', (e) => { applyQuality(e.target.value); e.target.blur(); });
  // Desktop focus hygiene: a clicked button keeps keyboard focus, and
  // from then on Enter would re-press it while the player means to
  // play. Hand focus back to the game after every button click.
  document.addEventListener('click', (e) => {
    const b = e.target.closest ? e.target.closest('button') : null;
    if (b) b.blur();
  });
  for (const btn of document.querySelectorAll('[data-build]')) {
    btn.addEventListener('click', () => { EH.Audio.ensure(); G.armBuild(btn.dataset.build); });
  }
  $('eatBtn').addEventListener('click', () => G.eatBerry());
  $('gatherBtn').addEventListener('click', () => G.interact());
  $('swingBtn').addEventListener('click', () => G.swing());

  function togglePause(force) {
    if (!G.started || G.over) return;
    G.paused = force !== undefined ? force : !G.paused;
    $('pause').classList.toggle('show', G.paused);
  }

  EH.Input.init(canvas, view, {
    onMute: () => $('muteBtn').click(),
    onPauseToggle: () => togglePause(),
  });

  // Default preset: High on desktop, Medium on small screens.
  const defaultQuality = Math.min(innerWidth, innerHeight) < 620 ? 'medium' : 'high';
  G.quality = defaultQuality;
  $('qualitySel').value = defaultQuality;
  resize();

  // A fresh hollow behind the title screen, so the first thing a
  // visitor sees is the game itself, already alive.
  G.newRun(EH.seedFromUrl(7));
  G.started = false;
  const isShot = EH.Shots.scene() !== null;
  if (isShot) {
    G.started = true;
    EH.Shots.apply(G);
    $('title').classList.remove('show');
    $('hud').classList.add('show');
  }

  // — HUD —
  const hpFill = $('hpFill'), hungerFill = $('hungerFill');
  function updateHud() {
    const S = G.state, p = S.player;
    hpFill.style.width = `${Math.max(0, p.health)}%`;
    hpFill.style.background = p.health > 35 ? '#A5C292' : '#D96C7B';
    $('hpText').textContent = `♥ Health ${Math.ceil(p.health)}`;
    hungerFill.style.width = `${Math.max(0, p.hunger)}%`;
    $('hungerText').textContent = `🍓 Hunger ${Math.ceil(p.hunger)}`;
    $('invWood').textContent = S.inventory.wood;
    $('invStone').textContent = S.inventory.stone;
    $('invBerry').textContent = S.inventory.berry;
    $('dayLabel').textContent = `Day ${S.day} · ${EH.phaseName(S.phase)}`;
    $('nightLabel').textContent = `🌙 ${S.nightsSurvived} · 👻 ${S.banished}`;
    const needle = $('dialNeedle');
    needle.style.transform = `rotate(${S.phase * 360}deg)`;
    for (const btn of document.querySelectorAll('[data-build]')) {
      btn.classList.toggle('armed', S.buildMode === btn.dataset.build);
      btn.classList.toggle('cant', !G.canAfford(btn.dataset.build));
    }
    if (S.message && S.time - S.messageAt > 4.2) {
      $('toast').classList.remove('show');
      S.message = '';
    }
  }

  // — the loop: requestAnimationFrame with delta clamped to 50 ms, so
  // a backgrounded tab can never teleport the simulation.
  let last = performance.now();
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt < 0) dt = 0;              // rAF timestamps can predate the boot clock
    if (dt > 0.05) dt = 0.05;
    if (G.started && !G.paused) G.update(dt);
    const S = G.state;
    if (S) {
      view.camX = Math.max(0, Math.min(EH.CONFIG.worldWidth - view.w, S.player.x - view.w / 2));
      view.camY = Math.max(0, Math.min(EH.CONFIG.worldHeight - view.h, S.player.y - view.h / 2));
      EH.Render.draw(ctx, S, view);
      if (G.started) updateHud();
    }
  }
  requestAnimationFrame(frame);
})();

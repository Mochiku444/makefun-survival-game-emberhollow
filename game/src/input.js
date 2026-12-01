// EMBERHOLLOW — input: keyboard and mouse first (the bounty asks for
// them), with a dynamic floating touch joystick as a second scheme
// that never interferes with the first.
'use strict';
window.EH = window.EH || {};

EH.Input = {
  pointerWorld: { x: 0, y: 0 },
  touch: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 },

  init(canvas, view, hooks) {
    const G = EH.Game;
    addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      EH.Audio.ensure();
      if (e.repeat) return;
      G.keys.add(e.code);
      if (!G.started || G.over) return;
      if (e.code === 'KeyE') G.interact();
      if (e.code === 'Space') G.swing();
      if (e.code === 'KeyQ') G.eatBerry();
      if (e.code === 'KeyM') hooks.onMute();
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (G.state && G.state.buildMode) { G.state.buildMode = null; G.state.ghost = null; }
        else hooks.onPauseToggle();
      }
      if (e.code === 'Digit1') G.armBuild('campfire');
      if (e.code === 'Digit2') G.armBuild('torch');
      if (e.code === 'Digit3') G.armBuild('wall');
      if (e.code === 'Digit4') G.armBuild('tent');
    });
    addEventListener('keyup', (e) => G.keys.delete(e.code));
    addEventListener('blur', () => G.keys.clear());

    const toWorld = (clientX, clientY) => {
      const r = canvas.getBoundingClientRect();
      return { x: clientX - r.left + view.camX, y: clientY - r.top + view.camY };
    };
    canvas.addEventListener('mousemove', (e) => {
      this.pointerWorld = toWorld(e.clientX, e.clientY);
      const p = G.state && G.state.player;
      if (p && !G.state.buildMode) { /* mouse does not steer facing; keys do */ }
    });
    canvas.addEventListener('mousedown', (e) => {
      EH.Audio.ensure();
      if (!G.started || G.over || G.paused) return;
      this.pointerWorld = toWorld(e.clientX, e.clientY);
      if (e.button === 2) {
        if (G.state.buildMode) { G.state.buildMode = null; G.state.ghost = null; }
        return;
      }
      if (e.button !== 0) return;
      if (G.state.buildMode) { G.placeBuild(); return; }
      // Click a node to gather it, click elsewhere to swing that way.
      const p = G.state.player;
      const node = G.nearestNode();
      const w = this.pointerWorld;
      if (node && Math.hypot(node.x - w.x, node.y - w.y) < 44 && Math.hypot(node.x - p.x, node.y - p.y) < EH.CONFIG.reach + 20) {
        G.gather(node);
      } else {
        p.faceX = w.x - p.x; p.faceY = w.y - p.y;
        const l = Math.hypot(p.faceX, p.faceY) || 1; p.faceX /= l; p.faceY /= l;
        G.swing();
      }
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    // Dynamic floating joystick: the stick is born where the finger
    // lands on the left half, dies when the finger lifts.
    const stick = document.getElementById('stick');
    const knob = document.getElementById('stickKnob');
    canvas.addEventListener('touchstart', (e) => {
      EH.Audio.ensure();
      for (const t of e.changedTouches) {
        if (this.touch.active || t.clientX > innerWidth * 0.55) continue;
        this.touch = { active: true, id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 };
        if (stick) {
          stick.style.display = 'block';
          stick.style.left = `${t.clientX - 55}px`; stick.style.top = `${t.clientY - 55}px`;
          knob.style.transform = 'translate(0px,0px)';
        }
      }
      e.preventDefault();
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      for (const t of e.changedTouches) {
        if (!this.touch.active || t.identifier !== this.touch.id) continue;
        let dx = t.clientX - this.touch.ox, dy = t.clientY - this.touch.oy;
        const d = Math.hypot(dx, dy), max = 46;
        if (d > max) { dx = dx / d * max; dy = dy / d * max; }
        this.touch.dx = dx / max; this.touch.dy = dy / max;
        if (knob) knob.style.transform = `translate(${dx}px,${dy}px)`;
      }
      e.preventDefault();
    }, { passive: false });
    const endTouch = (e) => {
      for (const t of e.changedTouches) {
        if (this.touch.active && t.identifier === this.touch.id) {
          this.touch = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
          if (stick) stick.style.display = 'none';
        }
      }
    };
    canvas.addEventListener('touchend', endTouch);
    canvas.addEventListener('touchcancel', endTouch);
    addEventListener('orientationchange', () => {
      this.touch = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
      if (stick) stick.style.display = 'none';
    });
  },
};

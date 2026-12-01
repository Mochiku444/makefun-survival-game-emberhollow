// EMBERHOLLOW — input: keyboard and mouse first (the bounty asks for
// them), with a dynamic floating touch joystick as a second scheme
// that never interferes with the first. All pointer work — mouse and
// touch alike — runs through Pointer Events: one code path updates
// pointerWorld, drives the build ghost, and places buildings, so a
// finger can do everything a mouse can. In build mode a touch drags
// the ghost and LIFTING the finger places the building; the joystick
// yields to build mode while it is armed.
'use strict';
window.EH = window.EH || {};

EH.Input = {
  pointerWorld: { x: 0, y: 0 },
  pointerSeen: false, // true once the pointer has really moved or pressed
  touch: { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 },
  buildPointerId: null,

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
    const stick = document.getElementById('stick');
    const knob = document.getElementById('stickKnob');
    const endStick = () => {
      this.touch = { active: false, id: null, ox: 0, oy: 0, dx: 0, dy: 0 };
      if (stick) stick.style.display = 'none';
    };

    canvas.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse') {
        this.pointerSeen = true;
        this.pointerWorld = toWorld(e.clientX, e.clientY);
        return;
      }
      // Touch / pen: the build finger drags the ghost; the joystick
      // finger steers the keeper. The two never share a pointer id.
      if (this.buildPointerId === e.pointerId) {
        this.pointerWorld = toWorld(e.clientX, e.clientY);
        return;
      }
      if (this.touch.active && e.pointerId === this.touch.id) {
        let dx = e.clientX - this.touch.ox, dy = e.clientY - this.touch.oy;
        const d = Math.hypot(dx, dy), max = 46;
        if (d > max) { dx = dx / d * max; dy = dy / d * max; }
        this.touch.dx = dx / max; this.touch.dy = dy / max;
        if (knob) knob.style.transform = `translate(${dx}px,${dy}px)`;
      }
    });

    canvas.addEventListener('pointerdown', (e) => {
      EH.Audio.ensure();
      if (!G.started || G.over || G.paused) return;
      if (e.pointerType !== 'mouse') e.preventDefault(); // no synthesized mouse events
      try { canvas.setPointerCapture(e.pointerId); } catch { /* capture is best-effort */ }

      if (e.pointerType === 'mouse') {
        this.pointerSeen = true;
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
        return;
      }

      // Touch / pen. Build mode claims the finger: it drags the ghost
      // and places on release, so the player can aim before paying.
      if (G.state.buildMode) {
        if (this.buildPointerId === null) {
          this.buildPointerId = e.pointerId;
          this.pointerSeen = true;
          this.pointerWorld = toWorld(e.clientX, e.clientY);
        }
        return;
      }
      // Dynamic floating joystick: the stick is born where the finger
      // lands on the left half, dies when the finger lifts.
      if (!this.touch.active && e.clientX <= innerWidth * 0.55) {
        this.touch = { active: true, id: e.pointerId, ox: e.clientX, oy: e.clientY, dx: 0, dy: 0 };
        if (stick) {
          stick.style.display = 'block';
          stick.style.left = `${e.clientX - 55}px`; stick.style.top = `${e.clientY - 55}px`;
          knob.style.transform = 'translate(0px,0px)';
        }
      }
    });

    const endPointer = (e) => {
      if (this.buildPointerId === e.pointerId) {
        this.buildPointerId = null;
        // Release places the building — but a cancelled gesture
        // (pointercancel) must never spend resources.
        if (e.type === 'pointerup' && G.started && !G.over && !G.paused && G.state.buildMode) {
          this.pointerWorld = toWorld(e.clientX, e.clientY);
          G.updateGhost();
          G.placeBuild();
        }
      }
      if (this.touch.active && e.pointerId === this.touch.id) endStick();
    };
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('orientationchange', () => { endStick(); this.buildPointerId = null; });
  },
};

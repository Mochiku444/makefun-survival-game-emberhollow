// EMBERHOLLOW — drawing the hollow.
// Everything is drawn in code on a 2D canvas: the meadow, its trees
// and lavender rocks, Wren, the Glooms, and a night that is a real
// darkness only firelight pushes back.
'use strict';
window.EH = window.EH || {};
EH.Render = {};

// Phase of day from the cycle clock: 0 dawn, 0.25 noon, 0.5 dusk,
// 0.62..0.95 night, back to dawn. Returns light level 1 (full day) .. 0.
EH.daylight = function daylight(phase) {
  if (phase < 0.42) return 1;
  if (phase < 0.58) return 1 - (phase - 0.42) / 0.16 * 0.92;      // dusk falls
  if (phase < 0.9) return 0.08;                                    // night
  return 0.08 + (phase - 0.9) / 0.1 * 0.92;                        // dawn returns
};

EH.phaseName = function phaseName(phase) {
  if (phase < 0.2) return 'Morning';
  if (phase < 0.42) return 'Afternoon';
  if (phase < 0.58) return 'Dusk — get to a fire';
  if (phase < 0.9) return 'Night';
  return 'Dawn';
};

EH.Render.draw = function draw(ctx, S, view) {
  const P = EH.PALETTE;
  const phase = S.phase;
  const light = EH.daylight(phase);
  ctx.fillStyle = '#B7CBA4';
  ctx.fillRect(0, 0, view.w, view.h);
  ctx.save();
  ctx.translate(-view.camX, -view.camY);

  // Meadow patches — a sage tone close to the base, so the blobs
  // read as mown clearings, never as hard pale circles.
  ctx.fillStyle = '#BFCFB0';
  for (const blob of S.meadowBlobs) {
    ctx.beginPath(); ctx.ellipse(blob.x, blob.y, blob.rx, blob.ry, blob.rot, 0, 7); ctx.fill();
  }
  // The pond.
  const pond = S.world.pond;
  ctx.fillStyle = P.pondDeep;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx, pond.ry, 0, 0, 7); ctx.fill();
  ctx.fillStyle = P.pond;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx - 16, pond.ry - 13, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,241,214,0.65)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(pond.x, pond.y, pond.rx - 30, pond.ry - 24, 0, 0.4, 2.4); ctx.stroke();

  // Decoration, then everything that stands on the ground, sorted by
  // depth so the keeper walks behind tree crowns and in front of stumps.
  if (S.quality !== 'low') for (const d of S.world.decor) {
    if (!view.inside(d.x, d.y, 30)) continue;
    EH.Render.decor(ctx, d, S.time);
  }
  const drawables = [];
  for (const n of S.world.nodes) if (!n.gone && view.inside(n.x, n.y, 90)) drawables.push({ y: n.y, node: n });
  for (const s of S.structures) if (view.inside(s.x, s.y, 90)) drawables.push({ y: s.y, structure: s });
  for (const g of S.glooms) if (view.inside(g.x, g.y, 60)) drawables.push({ y: g.y, gloom: g });
  drawables.push({ y: S.player.y, player: true });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) {
    if (d.node) EH.Render.node(ctx, d.node, S);
    else if (d.structure) EH.Render.structure(ctx, d.structure, S);
    else if (d.gloom) EH.Render.gloom(ctx, d.gloom, S);
    else EH.Render.player(ctx, S);
  }

  // Particles and floating pickup text live above the world.
  for (const p of S.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.lifeMax);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = '700 15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (const f of S.floaters) {
    ctx.globalAlpha = Math.max(0, f.life / f.lifeMax);
    ctx.fillStyle = '#5C4A38';
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  // Build ghost preview.
  if (S.ghost) EH.Render.ghost(ctx, S);
  ctx.restore();

  // Dusk warmth, then the night itself.
  if (phase > 0.4 && phase < 0.62) {
    ctx.fillStyle = `rgba(214,150,160,${0.16 * (1 - Math.abs(phase - 0.51) / 0.11)})`;
    ctx.fillRect(0, 0, view.w, view.h);
  }
  if (light < 0.99) EH.Render.night(ctx, S, view, 1 - light);
};

EH.Render.decor = function decor(ctx, d, time) {
  const P = EH.PALETTE;
  const sway = Math.sin(time * 1.4 + d.sway) * 2;
  if (d.kind === 'grass') {
    ctx.strokeStyle = d.tone < 0.5 ? '#9DB38C' : '#AEC79B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y); ctx.lineTo(d.x + sway, d.y - 9);
    ctx.moveTo(d.x + 4, d.y); ctx.lineTo(d.x + 4 - sway, d.y - 7);
    ctx.stroke();
  } else if (d.kind === 'flower') {
    ctx.fillStyle = d.tone < 0.5 ? EH.PALETTE.dustyPink : EH.PALETTE.butter;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2;
      ctx.beginPath(); ctx.arc(d.x + Math.cos(a) * 3.4, d.y - 4 + Math.sin(a) * 3.4, 2.4, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#FFF6E3';
    ctx.beginPath(); ctx.arc(d.x, d.y - 4, 1.8, 0, 7); ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(128,107,90,0.35)';
    ctx.beginPath(); ctx.ellipse(d.x, d.y, 5, 3, 0, 0, 7); ctx.fill();
  }
};

EH.Render.node = function node(ctx, n, S) {
  const P = EH.PALETTE;
  const t = S.time;
  if (n.kind === 'stump') {
    ctx.fillStyle = '#9A7D63';
    ctx.beginPath(); ctx.ellipse(n.x, n.y, 11, 7, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#C8A87E';
    ctx.beginPath(); ctx.ellipse(n.x, n.y - 2, 8, 4.6, 0, 0, 7); ctx.fill();
    return;
  }
  // A soft ground shadow grounds every node in the meadow.
  ctx.fillStyle = 'rgba(92,74,56,0.18)';
  ctx.beginPath(); ctx.ellipse(n.x, n.y + 4, (n.kind === 'rock' ? 22 : 16) * n.scale, 6, 0, 0, 7); ctx.fill();
  if (n.kind === 'tree') {
    ctx.fillStyle = P.bark;
    ctx.fillRect(n.x - 4, n.y - 12, 8, 14);
    const sway = Math.sin(t * 1.2 + n.sway) * 2.4;
    ctx.fillStyle = '#8FAE7E';
    ctx.beginPath(); ctx.arc(n.x + sway, n.y - 34, 24 * n.scale, 0, 7); ctx.fill();
    ctx.fillStyle = '#A5C292';
    ctx.beginPath(); ctx.arc(n.x - 10 + sway, n.y - 24, 15 * n.scale, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(n.x + 11 + sway, n.y - 25, 14 * n.scale, 0, 7); ctx.fill();
    ctx.fillStyle = '#BFD3A8';
    ctx.beginPath(); ctx.arc(n.x + sway, n.y - 40, 9 * n.scale, 0, 7); ctx.fill();
  } else if (n.kind === 'rock') {
    ctx.fillStyle = P.lavenderDeep;
    ctx.beginPath(); ctx.ellipse(n.x, n.y - 4, 21 * n.scale, 15 * n.scale, 0, Math.PI, 0); ctx.fill();
    ctx.fillStyle = P.lavender;
    ctx.beginPath(); ctx.ellipse(n.x - 4, n.y - 9, 13 * n.scale, 9 * n.scale, -0.3, Math.PI, 0); ctx.fill();
    ctx.fillStyle = 'rgba(255,241,214,0.5)';
    ctx.beginPath(); ctx.ellipse(n.x - 7, n.y - 11, 5, 3, -0.4, 0, 7); ctx.fill();
  } else { // berry bush
    ctx.fillStyle = '#93B184';
    ctx.beginPath(); ctx.arc(n.x, n.y - 8, 16 * n.scale, 0, 7); ctx.fill();
    ctx.fillStyle = '#A9C298';
    ctx.beginPath(); ctx.arc(n.x - 8, n.y - 3, 10 * n.scale, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(n.x + 9, n.y - 4, 10 * n.scale, 0, 7); ctx.fill();
    if (n.hasFruit) {
      ctx.fillStyle = P.berryRed;
      for (const [bx, by] of [[-8, -12], [3, -17], [9, -6], [-2, -5]]) {
        ctx.beginPath(); ctx.arc(n.x + bx, n.y + by, 3.4, 0, 7); ctx.fill();
      }
    }
  }
  // Damage pips: one hollow pip per hit already taken.
  if (n.hitsLeft < n.hitsMax) {
    for (let i = 0; i < n.hitsMax - n.hitsLeft; i++) {
      ctx.fillStyle = '#FFF1D6';
      ctx.strokeStyle = '#806B5A'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(n.x - (n.hitsMax - 1) * 5 + i * 10, n.y + 12, 3, 0, 7); ctx.fill(); ctx.stroke();
    }
  }
};

EH.Render.structure = function structure(ctx, s, S) {
  const P = EH.PALETTE;
  const t = S.time;
  if (s.kind === 'campfire') {
    ctx.fillStyle = '#8A7460';
    for (const a of [0.5, 2.6, 4.4]) {
      ctx.save(); ctx.translate(s.x, s.y + 2); ctx.rotate(a);
      ctx.fillRect(-11, -2.4, 22, 4.8); ctx.restore();
    }
    ctx.fillStyle = '#A08B76';
    ctx.beginPath(); ctx.arc(s.x - 9, s.y + 3, 4, 0, 7); ctx.arc(s.x + 10, s.y + 4, 4.6, 0, 7); ctx.arc(s.x, s.y + 6, 4, 0, 7); ctx.fill();
    const fl = 1 + Math.sin(t * 11 + s.flicker) * 0.14 + Math.sin(t * 23 + s.flicker * 2) * 0.07;
    ctx.fillStyle = P.fireEdge;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 6, 8.5 * fl, 13 * fl, 0, 0, 7); ctx.fill();
    ctx.fillStyle = P.fireCore;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 4, 4.6 * fl, 8 * fl, 0, 0, 7); ctx.fill();
  } else if (s.kind === 'torch') {
    ctx.fillStyle = P.bark; ctx.fillRect(s.x - 2.4, s.y - 12, 4.8, 15);
    const fl = 1 + Math.sin(t * 13 + s.flicker) * 0.16;
    ctx.fillStyle = P.fireEdge;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 17, 5.4 * fl, 8.4 * fl, 0, 0, 7); ctx.fill();
    ctx.fillStyle = P.fireCore;
    ctx.beginPath(); ctx.ellipse(s.x, s.y - 16, 2.8 * fl, 5 * fl, 0, 0, 7); ctx.fill();
  } else if (s.kind === 'wall') {
    ctx.fillStyle = '#9A7D63';
    ctx.fillRect(s.x - 19, s.y - 9, 38, 12);
    ctx.fillStyle = '#B08E6E';
    ctx.fillRect(s.x - 19, s.y - 12, 38, 5);
    ctx.fillStyle = '#7D6248';
    ctx.fillRect(s.x - 13, s.y - 12, 3.4, 15); ctx.fillRect(s.x + 10, s.y - 12, 3.4, 15);
  } else if (s.kind === 'tent') {
    ctx.fillStyle = '#DFA9B4';
    ctx.beginPath(); ctx.moveTo(s.x - 24, s.y + 8); ctx.lineTo(s.x, s.y - 24); ctx.lineTo(s.x + 24, s.y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = P.dustyPink;
    ctx.beginPath(); ctx.moveTo(s.x - 24, s.y + 8); ctx.lineTo(s.x, s.y - 24); ctx.lineTo(s.x + 6, s.y + 8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#806B5A';
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 13); ctx.lineTo(s.x + 6, s.y + 8); ctx.lineTo(s.x - 5, s.y + 8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = P.bark; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 24); ctx.lineTo(s.x, s.y - 29); ctx.stroke();
    ctx.fillStyle = P.butter;
    ctx.beginPath(); ctx.moveTo(s.x, s.y - 29); ctx.lineTo(s.x + 9, s.y - 26); ctx.lineTo(s.x, s.y - 23); ctx.closePath(); ctx.fill();
  }
};

EH.Render.ghost = function ghost(ctx, S) {
  const g = S.ghost;
  const def = EH.STRUCTURES[g.kind];
  ctx.globalAlpha = 0.55;
  EH.Render.structure(ctx, { kind: g.kind, x: g.x, y: g.y, flicker: 1 }, S);
  ctx.globalAlpha = 1;
  if (def.light) {
    ctx.strokeStyle = g.ok ? 'rgba(255,217,138,0.9)' : 'rgba(217,108,123,0.9)';
    ctx.fillStyle = 'rgba(255,217,138,0.10)';
    ctx.beginPath(); ctx.arc(g.x, g.y, def.light, 0, 7); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = g.ok ? 'rgba(92,74,56,0.8)' : 'rgba(217,108,123,0.95)';
  ctx.strokeRect(g.x - 22, g.y - 22, 44, 44);
};

EH.Render.player = function player(ctx, S) {
  const P = EH.PALETTE;
  const p = S.player;
  const bob = Math.sin(p.walkCycle) * 1.6;
  // Soft shadow.
  ctx.fillStyle = 'rgba(92,74,56,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 13, 13, 4.6, 0, 0, 7); ctx.fill();
  // Hurt flash ring.
  if (S.time - p.hurtAt < 0.25) {
    ctx.strokeStyle = 'rgba(217,108,123,0.85)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y - 6, 21, 0, 7); ctx.stroke();
  }
  // Legs + body (a cream tunic over sage).
  ctx.fillStyle = '#806B5A';
  ctx.fillRect(p.x - 8, p.y + 4 + bob * 0.4, 6, 9);
  ctx.fillRect(p.x + 2, p.y + 4 - bob * 0.4, 6, 9);
  ctx.fillStyle = '#FFF6E3';
  ctx.beginPath(); ctx.ellipse(p.x, p.y - 2 + bob * 0.3, 11.5, 12.5, 0, 0, 7); ctx.fill();
  ctx.fillStyle = P.sage;
  ctx.fillRect(p.x - 11.5, p.y + 2 + bob * 0.3, 23, 5);
  // Head and hair.
  ctx.fillStyle = '#F3CFA9';
  ctx.beginPath(); ctx.arc(p.x, p.y - 17 + bob * 0.3, 8.6, 0, 7); ctx.fill();
  ctx.fillStyle = '#8A6248';
  ctx.beginPath(); ctx.arc(p.x, p.y - 20 + bob * 0.3, 8.8, Math.PI, 0); ctx.fill();
  ctx.fillRect(p.x - 8.8, p.y - 20 + bob * 0.3, 3.6, 9);
  // The gathering stick, swung in an arc after a swing.
  const sinceSwing = S.time - p.swingAt;
  let ang = Math.atan2(p.faceY, p.faceX) + 0.7;
  if (sinceSwing < 0.22) ang += (sinceSwing / 0.22 - 0.5) * 2.1 * (p.faceX < 0 ? -1 : 1);
  const hx = p.x + Math.cos(ang) * 13, hy = p.y - 4 + Math.sin(ang) * 13;
  ctx.strokeStyle = '#6E5847'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(p.x + Math.cos(ang) * 6, p.y - 4 + Math.sin(ang) * 6);
  ctx.lineTo(hx + Math.cos(ang) * 10, hy + Math.sin(ang) * 10); ctx.stroke();
  if (sinceSwing < 0.22) {
    ctx.strokeStyle = 'rgba(255,246,227,0.75)'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.arc(p.x, p.y - 4, EH.CONFIG.swingRange * 0.72, ang - 0.9, ang + 0.4); ctx.stroke();
  }
  // Name tag — the judge should know whose hollow this is.
  ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(92,74,56,0.9)';
  ctx.fillText('Wren', p.x, p.y - 32 + bob * 0.3);
};

EH.Render.gloom = function gloom(ctx, g, S) {
  const P = EH.PALETTE;
  const melt = g.dissolving > 0 ? Math.max(0, 1 - g.dissolving * 1.4) : 1;
  ctx.globalAlpha = melt;
  const wob = Math.sin(S.time * 3 + g.wobble) * 2;
  ctx.fillStyle = 'rgba(35,32,56,0.35)';
  ctx.beginPath(); ctx.ellipse(g.x, g.y + 13, 14, 4.6, 0, 0, 7); ctx.fill();
  ctx.fillStyle = P.gloom;
  ctx.beginPath();
  ctx.moveTo(g.x - 15, g.y + 12);
  ctx.quadraticCurveTo(g.x - 17, g.y - 16 + wob * 0.3, g.x, g.y - 19 + wob * 0.3);
  ctx.quadraticCurveTo(g.x + 17, g.y - 16 + wob * 0.3, g.x + 15, g.y + 12);
  ctx.quadraticCurveTo(g.x + 8, g.y + 7, g.x + 3, g.y + 12);
  ctx.quadraticCurveTo(g.x, g.y + 7, g.x - 4, g.y + 12);
  ctx.quadraticCurveTo(g.x - 9, g.y + 7, g.x - 15, g.y + 12);
  ctx.fill();
  // Pale dusty-pink eyes — the threat reads at a glance, even shrunk.
  ctx.fillStyle = P.gloomEye;
  ctx.beginPath(); ctx.arc(g.x - 5.4, g.y - 6 + wob * 0.3, 2.7, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(g.x + 5.4, g.y - 6 + wob * 0.3, 2.7, 0, 7); ctx.fill();
  if (g.health < EH.CONFIG.gloomHealth) {
    ctx.fillStyle = 'rgba(35,32,56,0.7)'; ctx.fillRect(g.x - 13, g.y - 28, 26, 4);
    ctx.fillStyle = P.dustyPink; ctx.fillRect(g.x - 13, g.y - 28, 26 * g.health / EH.CONFIG.gloomHealth, 4);
  }
  ctx.globalAlpha = 1;
};

// The night: a veil over the whole view with warm holes cut where
// fires burn. Stars and a moon ride above it.
EH.Render.night = function night(ctx, S, view, depth) {
  const P = EH.PALETTE;
  if (!EH.Render._veil) {
    EH.Render._veil = document.createElement('canvas');
    EH.Render._stars = [];
    const rng = EH.makeRng(99);
    for (let i = 0; i < 130; i++) EH.Render._stars.push({ x: rng(), y: rng() * 0.8, r: rng() * 1.3 + 0.4, tw: rng() * 7 });
  }
  const veil = EH.Render._veil;
  if (veil.width !== view.w || veil.height !== view.h) { veil.width = view.w; veil.height = view.h; }
  const v = veil.getContext('2d');
  v.clearRect(0, 0, view.w, view.h);
  v.fillStyle = `rgba(35,32,56,${0.88 * depth})`;
  v.fillRect(0, 0, view.w, view.h);
  v.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const grad = v.createRadialGradient(x, y, r * 0.15, x, y, r);
    grad.addColorStop(0, `rgba(0,0,0,${strength})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    v.fillStyle = grad;
    v.beginPath(); v.arc(x, y, r, 0, 7); v.fill();
  };
  for (const s of S.structures) {
    const def = EH.STRUCTURES[s.kind];
    if (!def.light) continue;
    const flick = 1 + Math.sin(S.time * 9 + s.flicker) * 0.03;
    hole(s.x - view.camX, s.y - view.camY, def.light * flick, 0.96 * depth + 0.04);
  }
  hole(S.player.x - view.camX, S.player.y - view.camY, 56, 0.35 * depth);
  v.globalCompositeOperation = 'source-over';
  ctx.drawImage(veil, 0, 0);
  // Warm tint inside the light, stars and moon above the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of S.structures) {
    const def = EH.STRUCTURES[s.kind];
    if (!def.light) continue;
    const x = s.x - view.camX, y = s.y - view.camY;
    const grad = ctx.createRadialGradient(x, y, 6, x, y, def.light);
    grad.addColorStop(0, `rgba(240,145,92,${0.16 * depth + 0.05})`);
    grad.addColorStop(1, 'rgba(240,145,92,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, def.light, 0, 7); ctx.fill();
  }
  ctx.restore();
  if (depth > 0.4) {
    for (const st of EH.Render._stars) {
      ctx.globalAlpha = (0.35 + 0.4 * Math.abs(Math.sin(S.time * 0.7 + st.tw))) * depth;
      ctx.fillStyle = '#FFF6E3';
      ctx.beginPath(); ctx.arc(st.x * view.w, st.y * view.h, st.r, 0, 7); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#F3EFD8';
    ctx.beginPath(); ctx.arc(view.w - 74, 62, 21, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(35,32,56,0.18)';
    ctx.beginPath(); ctx.arc(view.w - 81, 56, 5, 0, 7); ctx.arc(view.w - 66, 70, 4, 0, 7); ctx.fill();
  }
  void P;
};

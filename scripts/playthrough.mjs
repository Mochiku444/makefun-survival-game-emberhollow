// EMBERHOLLOW organic-style playthrough: a policy bot that plays
// ONLY through real input events (keyboard holds, mouse moves and
// clicks, DOM button clicks). It reads game state to DECIDE inputs
// (observation) but never writes state. One full day/night cycle,
// then a second day: build a tent and sleep through night 2.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';
const root = new URL('..', import.meta.url).pathname;
const mime = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  try {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const data = await readFile(join(root, 'game', p.replace(/^\//, '')));
    res.writeHead(200, { 'content-type': mime[extname(p)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404); res.end('nf'); }
});
await new Promise((r) => server.listen(0, r));
const base = `http://127.0.0.1:${server.address().port}/index.html`;
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-gl=swiftshader'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto(base);
await page.click('#startBtn');

const held = new Set();
async function setKeys(want) {
  for (const k of [...held]) if (!want.has(k)) { await page.keyboard.up(k); held.delete(k); }
  for (const k of want) if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
}
const snap = () => page.evaluate(() => {
  const S = EH.Game.state, p = S.player;
  const nodes = S.world.nodes.filter((n) => !n.gone && n.kind !== 'stump' && (n.kind !== 'bush' || n.hasFruit))
    .map((n) => ({ kind: n.kind, x: n.x, y: n.y, d: Math.hypot(n.x - p.x, n.y - p.y) })).sort((a, b) => a.d - b.d);
  const fire = S.structures.find((s) => s.kind === 'campfire');
  const tent = S.structures.find((s) => s.kind === 'tent');
  return {
    t: Math.round(S.time), phase: S.phase, day: S.day, nights: S.nightsSurvived,
    hp: Math.round(p.health), hunger: Math.round(p.hunger), px: p.x, py: p.y,
    inv: { ...S.inventory }, built: S.built, gathered: S.gathered, banished: S.banished,
    glooms: S.glooms.length, over: EH.Game.over, paused: EH.Game.paused,
    fire: fire ? { x: fire.x, y: fire.y } : null, tent: tent ? { x: tent.x, y: tent.y } : null,
    lit: EH.lightAt(S.structures, p.x, p.y) > 0,
    fireD: fire ? Math.hypot(fire.x - p.x, fire.y - p.y) : -1,
    nearest: nodes[0] || null, nodes,
    gloomD: S.glooms.length ? Math.min(...S.glooms.map((g) => Math.hypot(g.x - p.x, g.y - p.y))) : 9999,
  };
});
async function moveToward(tx, ty, tol = 30) {
  const s = await snap();
  const dx = tx - s.px, dy = ty - s.py;
  const want = new Set();
  if (Math.abs(dx) > tol) want.add(dx > 0 ? 'KeyD' : 'KeyA');
  if (Math.abs(dy) > tol) want.add(dy > 0 ? 'KeyS' : 'KeyW');
  await setKeys(want);
  return Math.hypot(dx, dy);
}
async function stop() { await setKeys(new Set()); }
const log = [];
let lastLog = 0;
async function trace(s) {
  if (s.t - lastLog >= 10) { lastLog = s.t; log.push(`t=${s.t} day${s.day} phase=${s.phase.toFixed(2)} hp=${s.hp} hunger=${s.hunger} inv=${s.inv.wood}w/${s.inv.stone}s/${s.inv.berry}b built=${s.built} glooms=${s.glooms} lit=${s.lit} fireD=${Math.round(s.fireD)} pos=${Math.round(s.px)},${Math.round(s.py)}`); }
}
let ate = 0, slept = false, facedGloom = false, builtKinds = new Set();
let lastHp = 100;

// Phase goals driven by the bot's own plan, executed with real inputs.
const deadline = Date.now() + 560_000;
while (Date.now() < deadline) {
  const s = await snap();
  if (lastHp !== undefined && s.hp < lastHp - 4) log.push(`HP DROP ${lastHp} -> ${s.hp} at t=${s.t} phase=${s.phase.toFixed(2)} lit=${s.lit} fireD=${Math.round(s.fireD)} glooms=${s.glooms} gloomD=${Math.round(s.gloomD)} pos=${Math.round(s.px)},${Math.round(s.py)}`);
  lastHp = s.hp;
  await trace(s);
  if (s.over) { log.push('GAME OVER'); break; }
  if (s.glooms > 0) facedGloom = true;
  if (s.day >= 3) { log.push('REACHED DAY 3'); break; }
  const isNight = s.phase >= 0.58 && s.phase < 0.9;

  // Eat when hungry (real Q key).
  if (s.hunger < 45 && s.inv.berry > 0) { await page.keyboard.press('KeyQ'); ate++; await page.waitForTimeout(150); continue; }

  if (!isNight && s.phase >= 0.45 && s.fire) {
    // DUSK: a prudent keeper heads home before dark.
    const d = await moveToward(s.fire.x + 30, s.fire.y + 20, 20);
    if (d < 44) await stop(); else await page.waitForTimeout(110);
    if (s.hunger < 55 && s.inv.berry > 0) { await page.keyboard.press('KeyQ'); ate++; }
    await page.waitForTimeout(120);
    continue;
  }
  if (!isNight) {
    // DAY: gather plan — campfire first (5w/2s), then berries, then tent wood (6w) on day 2.
    let target = null, hits = 0;
    if (!s.fire && s.inv.wood < 5) target = s.nodes.find((n) => n.kind === 'tree');
    else if (!s.fire && s.inv.stone < 2) target = s.nodes.find((n) => n.kind === 'rock');
    else if (!s.fire) {
      // Build the campfire with keyboard + mouse, beside the keeper.
      await stop();
      await page.keyboard.press('Digit1');
      await page.waitForTimeout(120);
      await page.mouse.move(640 + 90, 360 + 50); await page.waitForTimeout(120);
      await page.mouse.click(640 + 90, 360 + 50);
      await page.waitForTimeout(250);
      const s2 = await snap(); if (s2.fire) builtKinds.add('campfire');
      continue;
    } else if (s.inv.berry < 3) target = s.nodes.find((n) => n.kind === 'bush');
    if (target && s.fire && Math.hypot(target.x - s.fire.x, target.y - s.fire.y) > 650) target = null;
    else if (s.day >= 2 && !s.tent && s.inv.wood < 6) target = s.nodes.find((n) => n.kind === 'tree');
    else if (s.day >= 2 && !s.tent) {
      await stop();
      await page.keyboard.press('Digit4');
      await page.waitForTimeout(120);
      // Place the tent ~110px from the campfire: structures need 40px
      // spacing, and the keeper must sleep inside the fire's light.
      await page.mouse.move(640 - 120, 360 - 60); await page.waitForTimeout(120);
      await page.mouse.click(640 - 120, 360 - 60);
      await page.waitForTimeout(250);
      const s2 = await snap(); if (s2.tent) builtKinds.add('tent');
      continue;
    } else if (s.inv.wood < 14 || s.inv.berry < 6) target = s.nearest; // top up, but do not hoard
    if (!target) { await page.waitForTimeout(300); continue; }
    const d = await moveToward(target.x, target.y, 26);
    if (d < 66) { await stop(); await page.keyboard.press('KeyE'); await page.waitForTimeout(210); }
    else await page.waitForTimeout(110);
    continue;
  }

  // NIGHT: sleep by the tent if it exists and we are beside fire+tent.
  if (s.tent && s.fire && !slept) {
    const d = await moveToward(s.tent.x + 20, s.tent.y + 10, 18);
    if (d < 40) {
      await stop();
      await page.keyboard.press('KeyE'); // interact: sleep (beside tent, in firelight)
      await page.waitForTimeout(400);
      const s2 = await snap();
      if (s2.phase < 0.58 || s2.day > s.day) { slept = true; log.push(`SLEPT: day ${s.day} -> ${s2.day}, hunger ${s.hunger} -> ${s2.hunger}`); }
      continue;
    }
    await page.waitForTimeout(110); continue;
  }
  // Otherwise hold the firelight: stay near the campfire, swing at close Glooms.
  if (s.fire) {
    const d = await moveToward(s.fire.x + 30, s.fire.y + 20, 20);
    if (d >= 40) { await page.waitForTimeout(110); continue; }
    await stop();
    if (s.gloomD < 78) { await page.keyboard.press('Space'); await page.waitForTimeout(200); }
    else await page.waitForTimeout(160);
    continue;
  }
  // No fire at night (should not happen with this plan): run to nearest light-less safety = keep moving.
  await page.waitForTimeout(200);
}
await stop();
const end = await snap();
console.log(log.join('\n'));
console.log(JSON.stringify({ endDay: end.day, nights: end.nights, hp: end.hp, hunger: end.hunger, built: end.built, gathered: end.gathered, banished: end.banished, ate, slept, facedGloom, builtKinds: [...builtKinds], over: end.over, errors }, null, 1));
await page.screenshot({ path: '/tmp/playthrough-end.jpg', type: 'jpeg', quality: 80 });
await browser.close(); server.close();

// EMBERHOLLOW regression suite for the targeted bug-fix round.
// Chromium + touch EMULATION throughout (never a physical device).
// State reads go through the game's own objects; scene staging uses
// the game's ?shot= test route, labeled as staged where used.
import { chromium } from 'playwright-core';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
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

let pass = 0, fail = 0; const failures = [];
function check(name, cond, detail = '') {
  if (cond) { pass++; console.log(`PASS  ${name}`); }
  else { fail++; failures.push(name); console.log(`FAIL  ${name} ${detail}`); }
}
function watch(page, bag) {
  let live = false;
  page.on('pageerror', (e) => bag.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') bag.push(`console: ${m.text()}`); });
  page.on('request', (r) => { if (live && r.resourceType() !== 'document') bag.push(`request: ${r.url()}`); });
  page.on('framenavigated', (f) => { if (f === page.mainFrame()) live = false; });
  page.on('load', () => setTimeout(() => { live = true; }, 50));
}
async function touchDrag(page, x0, y0, x1, y1, holdMs = 0) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: x0, y: y0, id: 1 }] });
  await page.waitForTimeout(60);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x1, y: y1, id: 1 }] });
  if (holdMs) await page.waitForTimeout(holdMs);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

// — 1. Keyboard movement + gather + swing + pause (desktop) —
{
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(base);
  await page.click('#startBtn'); await page.waitForTimeout(300);
  const x0 = await page.evaluate(() => EH.Game.state.player.x);
  await page.keyboard.down('KeyD'); await page.waitForTimeout(350); await page.keyboard.up('KeyD');
  const x1 = await page.evaluate(() => EH.Game.state.player.x);
  check('keyboard moves the keeper', x1 > x0 + 40, `${x0} -> ${x1}`);
  await page.keyboard.press('Space');
  check('Space swings', await page.evaluate(() => EH.Game.state.time - EH.Game.state.player.swingAt < 0.6));
  await page.keyboard.press('Escape');
  check('Esc pauses', await page.evaluate(() => EH.Game.paused === true && document.getElementById('pause').classList.contains('show')));
  await page.click('#resumeBtn');
  check('resume works', await page.evaluate(() => EH.Game.paused === false));
  check('desktop session: no errors, no network', errs.length === 0, errs.join('; '));
  await ctx.close();
}

// — 2. Touch joystick movement (emulated touch drag, left half) —
{
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(base);
  await page.tap('#startBtn'); await page.waitForTimeout(300);
  const x0 = await page.evaluate(() => EH.Game.state.player.x);
  await touchDrag(page, 90, 620, 150, 620); // drag right = walk right; release ends it
  await page.waitForTimeout(120);
  const mid = await page.evaluate(() => ({ x: EH.Game.state.player.x, stick: EH.Input.touch.active }));
  // hold a second drag to accumulate visible movement
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 90, y: 620, id: 2 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 620, id: 2 }] });
  await page.waitForTimeout(500);
  const held = await page.evaluate(() => ({ x: EH.Game.state.player.x, dx: EH.Input.touch.dx }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
  await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ x: EH.Game.state.player.x, active: EH.Input.touch.active }));
  check('touch joystick: drag right moves keeper right', held.x > x0 + 30, `${x0} -> ${held.x}`);
  check('touch joystick: dx reported while held', held.dx > 0.5, `dx=${held.dx}`);
  check('touch joystick: release resets input (no stuck movement)', after.active === false && Math.abs(after.x - held.x) < 30, `drift ${after.x - held.x}`);
  check('touch session: no errors, no network', errs.length === 0, errs.join('; '));
  await ctx.close();
}

// — 3. Touch placement for all four structures + costs + ghost —
{
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(`${base}?shot=build&seed=7`); await page.waitForTimeout(900);
  const inv = () => page.evaluate(() => ({ ...EH.Game.state.inventory }));
  const nStruct = () => page.evaluate(() => EH.Game.state.structures.length);
  const i0 = await inv(); const n0 = await nStruct();
  // Campfire is pre-armed by the scene: drag the ghost, check tracking mid-drag, release to place.
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 110, y: 660, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 150, y: 610, id: 1 }] });
  await page.waitForTimeout(120);
  const ghostMid = await page.evaluate(() => ({ g: EH.Game.state.ghost, pw: EH.Input.pointerWorld }));
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await page.waitForTimeout(250);
  const i1 = await inv();
  check('ghost preview tracks the finger mid-drag', ghostMid.g && Math.abs(ghostMid.g.x - ghostMid.pw.x) < 2 && Math.abs(ghostMid.g.y - ghostMid.pw.y) < 2, JSON.stringify(ghostMid));
  check('touch places Campfire on release', (await nStruct()) === n0 + 1);
  check('Campfire cost deducted (5 wood, 2 stone)', i0.wood - i1.wood === 5 && i0.stone - i1.stone === 2, JSON.stringify({ i0, i1 }));
  await ctx.close();

  // Torch + Wall from fresh staged scenes (panel buttons arm them).
  for (const [kind, btn, dw, ds] of [['Torch', 'torch', 2, 0], ['Wall', 'wall', 3, 1]]) {
    const c2 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const p2 = await c2.newPage(); watch(p2, errs);
    await p2.goto(`${base}?shot=build&seed=7`); await p2.waitForTimeout(900);
    await p2.evaluate(() => { EH.Game.state.buildMode = null; }); // un-arm the scene's campfire
    await p2.tap(`[data-build="${btn}"]`); await p2.waitForTimeout(150);
    const b0 = await p2.evaluate(() => ({ ...EH.Game.state.inventory })); const s0 = await p2.evaluate(() => EH.Game.state.structures.length);
    await p2.touchscreen.tap(110, 650); await p2.waitForTimeout(250);
    const b1 = await p2.evaluate(() => ({ ...EH.Game.state.inventory }));
    check(`touch places ${kind}`, (await p2.evaluate(() => EH.Game.state.structures.length)) === s0 + 1);
    check(`${kind} cost deducted`, b0.wood - b1.wood === dw && b0.stone - b1.stone === ds, JSON.stringify({ b0, b1 }));
    await c2.close();
  }
  // Tent: needs 6 wood. The DAY scene stocks 4 and stages a tree one
  // hit from felling beside Wren — fell it with E for the last wood.
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p3 = await c3.newPage(); watch(p3, errs);
  await p3.goto(`${base}?shot=day&seed=7`); await p3.waitForTimeout(900);
  for (let i = 0; i < 4; i++) {
    const w = await p3.evaluate(() => EH.Game.state.inventory.wood);
    if (w >= 6) break;
    await p3.keyboard.press('KeyE'); await p3.waitForTimeout(180);
  }
  await p3.tap('[data-build="tent"]'); await p3.waitForTimeout(150);
  const t0 = await p3.evaluate(() => ({ ...EH.Game.state.inventory })); const ts0 = await p3.evaluate(() => EH.Game.state.structures.length);
  await p3.touchscreen.tap(105, 655); await p3.waitForTimeout(250);
  const t1 = await p3.evaluate(() => ({ ...EH.Game.state.inventory }));
  check('touch places Tent', (await p3.evaluate(() => EH.Game.state.structures.length)) === ts0 + 1);
  check('Tent cost deducted (6 wood)', t0.wood - t1.wood === 6, JSON.stringify({ t0, t1 }));
  // Invalid placement: arm a torch, drag onto the campfire (too close), release.
  await p3.evaluate(() => { EH.Game.state.inventory.wood += 4; });
  await p3.tap('[data-build="torch"]'); await p3.waitForTimeout(150);
  const camp = await p3.evaluate(() => { const s = EH.Game.state.structures.find((x) => x.kind === 'campfire'); const S = EH.Game.state; return { sx: s.x - (S.player.x - 195), sy: s.y - (S.player.y - 422) }; });
  const wBefore = await p3.evaluate(() => EH.Game.state.inventory.wood);
  await p3.touchscreen.tap(Math.round(camp.sx), Math.round(camp.sy)); await p3.waitForTimeout(250);
  const wAfter = await p3.evaluate(() => EH.Game.state.inventory.wood);
  const toast = await p3.evaluate(() => document.getElementById('toast').textContent);
  check('invalid placement refused with feedback, no charge', wAfter === wBefore && /build there/.test(toast), `toast="${toast}"`);
  check('placement sessions: no errors, no network', errs.length === 0, errs.join('; '));
  await c3.close();
}

// — 4. HUD + toast at four mobile sizes (emulation) —
for (const [w, h] of [[320, 568], [360, 800], [390, 844], [412, 915]]) {
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(base);
  await page.tap('#startBtn'); await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    document.getElementById('dayLabel').textContent = 'Day 12 · Afternoon';
    document.getElementById('nightLabel').textContent = '🌙 12 · 👻 99';
    document.getElementById('invWood').textContent = '999';
    document.getElementById('invStone').textContent = '888';
    document.getElementById('invBerry').textContent = '777';
    EH.Game.say('Dawn of day 2 — you kept the hollow another night');
    const stats = document.getElementById('stats');
    const sr = stats.getBoundingClientRect();
    const br = document.getElementById('buildPanel').getBoundingClientRect();
    const tr = document.getElementById('toast').getBoundingClientRect();
    const btns = [...document.querySelectorAll('.touchBtn')].map((b) => b.getBoundingClientRect());
    const overlap = btns.some((b) => Math.max(0, Math.min(tr.right, b.right) - Math.max(tr.left, b.left)) * Math.max(0, Math.min(tr.bottom, b.bottom) - Math.max(tr.top, b.top)) > 0);
    return {
      statsOverflow: stats.scrollWidth > stats.clientWidth + 1,
      statsVsBuild: sr.right > br.left + 1,
      toastOverlap: overlap,
      toastVisible: document.getElementById('toast').classList.contains('show') && tr.width > 0,
      docOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  check(`HUD ${w}x${h}: no stats overflow, no panel collision, no doc overflow`, !m.statsOverflow && !m.statsVsBuild && !m.docOverflow, JSON.stringify(m));
  check(`Toast ${w}x${h}: visible and clear of touch buttons`, m.toastVisible && !m.toastOverlap, JSON.stringify(m));
  check(`HUD ${w}x${h}: no errors`, errs.length === 0, errs.join('; '));
  await ctx.close();
}

// — 5. Gloom light logic: three cases (function-level, real build) —
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base); await page.click('#startBtn'); await page.waitForTimeout(300);
  const r = await page.evaluate(() => {
    const S = EH.Game.state;
    const A = EH.makeStructure('campfire', 1000, 1000);   // light 150
    const B = EH.makeStructure('torch', 1400, 1000);      // light 80
    const run = (px, py, gx) => {
      S.structures.length = 0; S.structures.push(A, B);
      S.player.x = px; S.player.y = py;
      const g = EH.makeGloom(gx, 1000, () => 0.5);
      const x0 = g.x; EH.stepGloom(g, S.player, S.structures, 1, 0);
      return Math.round((x0 - g.x) * 10) / 10;
    };
    // Keeper in the dark beyond B; the Gloom walks +x toward him and
    // its ahead-point lands inside B's light: it must hold (0).
    S.structures.length = 0; S.structures.push(A, B);
    S.player.x = 1700; S.player.y = 1000;
    const gd = EH.makeGloom(1295, 1000, () => 0.5);
    const dx0 = gd.x; EH.stepGloom(gd, S.player, S.structures, 1, 0);
    return {
      keeperInA_gloomAtB: run(1000, 1000, 1505),  // must be 0 (held)
      keeperInB_gloomAtB: run(1400, 1000, 1505),  // same source: must ALSO be 0 (desktop-polish fix: no creep into the keeper's own light — playthrough v2 evidence)
      keeperDark_gloomAtB: Math.round((gd.x - dx0) * 10) / 10, // toward-keeper movement: must be 0
    };
  });
  check('Gloom held at Torch B while keeper lit by Campfire A', r.keeperInA_gloomAtB === 0, JSON.stringify(r));
  check('Gloom held at Torch B even when keeper stands in that same light', r.keeperInB_gloomAtB === 0, JSON.stringify(r));
  check('Gloom held at any light when keeper is in the dark', r.keeperDark_gloomAtB === 0, JSON.stringify(r));
  await ctx.close();
}

// — 6. Staged day/night scenes + combat contact (as in the 18/18 QA) —
{
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(`${base}?shot=night&seed=7`); await page.waitForTimeout(1400);
  const night = await page.evaluate(() => ({ g: EH.Game.state.glooms.length, phase: EH.Game.state.phase, hp: EH.Game.state.player.health }));
  check('night scene: Glooms spawn and hunt (staged scene)', night.g >= 4 && night.phase >= 0.58, JSON.stringify(night));
  await page.goto(`${base}?shot=day&seed=7`); await page.waitForTimeout(900);
  const day = await page.evaluate(() => ({ g: EH.Game.state.glooms.length, phase: EH.Game.state.phase }));
  check('day scene: no Glooms, daytime phase (staged scene)', day.g === 0 && day.phase < 0.42, JSON.stringify(day));
  check('scene sessions: no errors, no network', errs.length === 0, errs.join('; '));
  await ctx.close();
}

// — 7. Desktop layouts —
for (const [w, h] of [[1366, 768], [1920, 1080]]) {
  const errs = [];
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage(); watch(page, errs);
  await page.goto(base); await page.click('#startBtn'); await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const ids = ['stats', 'inv', 'buildPanel', 'controlsHint'];
    const out = {};
    for (const id of ids) { const r = document.getElementById(id).getBoundingClientRect(); out[id] = r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }
    return out;
  });
  check(`desktop ${w}x${h}: all HUD panels inside viewport`, Object.values(m).every(Boolean), JSON.stringify(m));
  check(`desktop ${w}x${h}: no errors, no network`, errs.length === 0, errs.join('; '));
  await ctx.close();
}

console.log(`\n${pass}/${pass + fail} regression checks passed`);
if (failures.length) console.log(`failures: ${failures.join(' | ')}`);
await browser.close();
server.close();
process.exit(fail ? 1 : 0);

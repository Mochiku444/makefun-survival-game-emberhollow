// EMBERHOLLOW bug reproduction — run BEFORE fixes to record the
// original behavior. Chromium touch emulation (not a physical device).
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
const exe = process.env.CHROME_PATH;
const browser = await chromium.launch({ executablePath: exe, args: ['--use-gl=swiftshader'] });
const out = (k, v) => console.log(`${k}: ${JSON.stringify(v)}`);

// — R1: touch build placement (shot=build arms a campfire, stocked) —
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${base}?shot=build&seed=7`);
  await page.waitForTimeout(900);
  const before = await page.evaluate(() => ({ n: window.EH.Game.state.structures.length, pw: { ...window.EH.Input.pointerWorld }, mode: window.EH.Game.state.buildMode }));
  await page.touchscreen.tap(120, 640); // open ground, lower-left of the camp
  await page.waitForTimeout(400);
  const after = await page.evaluate(() => ({ n: window.EH.Game.state.structures.length, pw: { ...window.EH.Input.pointerWorld }, mode: window.EH.Game.state.buildMode, ghost: window.EH.Game.state.ghost }));
  out('R1 touch-build BEFORE', before);
  out('R1 touch-build AFTER tap', after);
  out('R1 verdict', after.n > before.n ? 'placement WORKED' : 'BUG: touch tap placed nothing');
  await ctx.close();
}

// — R2: HUD stress at 320x568 with the longest real labels —
{
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.click('#startBtn');
  await page.waitForTimeout(400);
  const m = await page.evaluate(() => {
    document.getElementById('dayLabel').textContent = 'Day 12 · Afternoon';
    document.getElementById('nightLabel').textContent = '🌙 12 · 👻 99';
    document.getElementById('invWood').textContent = '999';
    const stats = document.getElementById('stats').getBoundingClientRect();
    const build = document.getElementById('buildPanel').getBoundingClientRect();
    const dayRow = document.getElementById('dayRow').getBoundingClientRect();
    const night = document.getElementById('nightLabel').getBoundingClientRect();
    return {
      statsW: Math.round(stats.width), statsScrollW: document.getElementById('stats').scrollWidth,
      dayRowW: Math.round(dayRow.width), nightRight: Math.round(night.right), statsRight: Math.round(stats.right),
      overlapStatsBuild: stats.right > build.left, docOverflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  out('R2 HUD 320px', m);
  out('R2 verdict', (m.nightRight > m.statsRight + 1 || m.overlapStatsBuild || m.docOverflow) ? 'BUG: HUD overflow/collision' : 'no overflow');
  await ctx.close();
}

// — R3: toast vs touch buttons at 360x800 (coarse pointer) —
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.click('#startBtn');
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    window.EH.Game.say('Dawn of day 2 — you kept the hollow another night');
    const t = document.getElementById('toast').getBoundingClientRect();
    const btns = [...document.querySelectorAll('.touchBtn')].map((b) => b.getBoundingClientRect());
    const inter = btns.map((b) => {
      const x = Math.max(0, Math.min(t.right, b.right) - Math.max(t.left, b.left));
      const y = Math.max(0, Math.min(t.bottom, b.bottom) - Math.max(t.top, b.top));
      return Math.round(x * y);
    });
    return { toast: { top: Math.round(t.top), bottom: Math.round(t.bottom), left: Math.round(t.left), right: Math.round(t.right) }, overlapAreas: inter };
  });
  out('R3 toast overlap', m);
  out('R3 verdict', m.overlapAreas.some((a) => a > 0) ? 'BUG: toast covers touch buttons' : 'no overlap');
  await ctx.close();
}

// — R4: Gloom at Torch B while keeper is lit by Campfire A —
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(base);
  await page.click('#startBtn');
  await page.waitForTimeout(300);
  const m = await page.evaluate(() => {
    const S = window.EH.Game.state;
    const A = window.EH.makeStructure('campfire', 1000, 1000);
    const B = window.EH.makeStructure('torch', 1400, 1000);
    S.structures.length = 0; S.structures.push(A, B);
    S.player.x = 1000; S.player.y = 1000; // keeper stands in A's light
    const g = window.EH.makeGloom(1400 + 105, 1000, () => 0.5); // just outside B's light (r=80)
    const x0 = g.x;
    window.EH.stepGloom(g, S.player, S.structures, 1, 0); // one 1s step toward the keeper
    return { from: x0, to: Math.round(g.x * 10) / 10, moved: Math.round((x0 - g.x) * 10) / 10, keeperLit: window.EH.lightAt(S.structures, 1000, 1000) > 0, gloomInBLight: window.EH.lightAt(S.structures, g.x, g.y) > 0 };
  });
  out('R4 two-light Gloom', m);
  out('R4 verdict', m.moved > 0 ? 'BUG: Gloom advanced into Torch B light while keeper was lit by Campfire A' : 'Gloom held at B');
  await ctx.close();
}

await browser.close();
server.close();

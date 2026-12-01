// EMBERHOLLOW — automated browser QA and screenshot capture.
//
// Serves game/ itself on a scratch port, then drives Chromium:
//   1. a live-play run — title, SURVIVE, keyboard movement, a swing,
//      pause and resume — failing on any page or console error and on
//      any network request (the game must play fully offline);
//   2. a night-scene run proving Glooms spawn and hunt in the dark;
//   3. the four review screenshots from shots.json, taken from the
//      game's staged scenes (?shot=…) at 1280x800 into screenshots/.
//
// Usage: node scripts/capture.mjs   (needs playwright-core installed
// in this workspace and a Chromium executable; see QA-REPORT.md)

import { createServer } from 'node:http';
import { readFileSync, statSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = fileURLToPath(new URL('..', import.meta.url));
const gameRoot = join(root, 'game');
const shots = JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'));
const CHROME = process.env.CHROME_PATH ?? '/opt/meta-chromium/chrome';
const PORT = 8199;

const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url ?? '/', 'http://x');
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
    if (path === '/') path = '/index.html';
    const body = await readFile(join(gameRoot, path));
    res.writeHead(200, { 'content-type': types[extname(path)] ?? 'application/octet-stream' });
    res.end(body);
  } catch { res.writeHead(404).end('nf'); }
});
await new Promise((r) => server.listen(PORT, r));
const base = `http://127.0.0.1:${PORT}/`;

const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
}

const browser = await chromium.launch({ executablePath: CHROME, args: ['--no-sandbox'] });

// — live play —
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const external = [];
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  page.on('request', (r) => { if (!r.url().startsWith(base) && !r.url().startsWith('data:')) external.push(r.url()); });

  await page.goto(base, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  check('title screen shows EMBERHOLLOW', await page.locator('#title.show').count() === 1);
  await page.click('#startBtn');
  await page.waitForTimeout(300);
  check('SURVIVE starts the run and shows the HUD', await page.evaluate(() => EH.Game.started && document.getElementById('hud').classList.contains('show')));
  const x0 = await page.evaluate(() => EH.Game.state.player.x);
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(500);
  await page.keyboard.up('KeyD');
  const x1 = await page.evaluate(() => EH.Game.state.player.x);
  check('keyboard movement moves Wren', x1 > x0 + 40, `x ${Math.round(x0)} -> ${Math.round(x1)}`);
  await page.keyboard.press('Space');
  await page.waitForTimeout(120);
  check('Space swings the stick', await page.evaluate(() => EH.Game.state.time - EH.Game.state.player.swingAt < 0.5));
  await page.keyboard.press('KeyE');
  await page.waitForTimeout(120);
  check('E interacts without error', errors.length === 0);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('Esc pauses', await page.evaluate(() => EH.Game.paused));
  await page.click('#resumeBtn');
  await page.waitForTimeout(150);
  check('Resume unpauses', await page.evaluate(() => !EH.Game.paused));
  const hud = await page.evaluate(() => ({
    hp: document.getElementById('hpText').textContent,
    hunger: document.getElementById('hungerText').textContent,
    day: document.getElementById('dayLabel').textContent,
  }));
  check('HUD shows health, hunger and day/phase', /Health/.test(hud.hp) && /Hunger/.test(hud.hunger) && /Day 1/.test(hud.day), JSON.stringify(hud));
  check('no network requests during play (offline)', external.length === 0, external.join(','));
  check('zero console/page errors in live play', errors.length === 0, errors.join(' | '));
  await page.close();
}

// — night scene: the threat is real —
{
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`${base}?shot=night&seed=7`, { waitUntil: 'load' });
  await page.waitForTimeout(600);
  const before = await page.evaluate(() => EH.Game.state.glooms.map((g) => [g.x, g.y]));
  await page.waitForTimeout(1200);
  const after = await page.evaluate((b) => ({
    glooms: EH.Game.state.glooms.length,
    moved: EH.Game.state.glooms.some((g, i) => !b[i] || Math.hypot(g.x - b[i][0], g.y - b[i][1]) > 4),
    phase: EH.Game.state.phase,
  }), before);
  check('night scene holds live Glooms', after.glooms >= 3, `${after.glooms} glooms`);
  check('Glooms move (they hunt)', after.moved);
  check('night scene is at night', after.phase >= 0.58 && after.phase < 0.9, `phase ${after.phase.toFixed(2)}`);
  check('zero page errors in night scene', errors.length === 0, errors.join(' | '));
  await page.close();
}

// — screenshots —
for (const shot of shots) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(base + shot.query, { waitUntil: 'load' });
  await page.waitForTimeout(1100);
  const out = join(root, 'screenshots', shot.name);
  await page.screenshot({ path: out, type: 'jpeg', quality: 84 });
  const bytes = statSync(out).size;
  check(`screenshot ${shot.name}`, errors.length === 0 && bytes <= 262144, `${bytes} bytes, errors: ${errors.join(' | ') || 'none'}`);
  await page.close();
}

await browser.close();
server.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);

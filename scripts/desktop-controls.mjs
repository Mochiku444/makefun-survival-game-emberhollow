// EMBERHOLLOW desktop control audit — keyboard/mouse only, at the
// three target desktop resolutions. Includes verification of the
// desktop-polish fixes (ghost spawn beside keeper, button blur).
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
let pass = 0, fail = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? ' — ' + extra : ''}`); ok ? pass++ : fail++; };

for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
  const tag = `${w}x${h}`;
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.goto(base);
  await page.click('#startBtn'); await page.waitForTimeout(250);
  const pos = () => page.evaluate(() => ({ x: EH.Game.state.player.x, y: EH.Game.state.player.y }));
  // WASD + arrows, one direction each.
  const p0 = await pos();
  await page.keyboard.down('KeyD'); await page.waitForTimeout(300); await page.keyboard.up('KeyD');
  const p1 = await pos(); check(`${tag} D moves right`, p1.x > p0.x + 40, `dx=${Math.round(p1.x - p0.x)}`);
  await page.keyboard.down('ArrowUp'); await page.waitForTimeout(300); await page.keyboard.up('ArrowUp');
  const p2 = await pos(); check(`${tag} ArrowUp moves up`, p2.y < p1.y - 40, `dy=${Math.round(p2.y - p1.y)}`);
  // Window blur clears held keys (no stuck movement).
  await page.keyboard.down('KeyA');
  await page.evaluate(() => dispatchEvent(new Event('blur')));
  await page.waitForTimeout(300);
  const p3 = await pos(); check(`${tag} blur clears keys (no stuck move)`, Math.abs(p3.x - p2.x) < 3, `dx=${Math.round(p3.x - p2.x)}`);
  await page.keyboard.up('KeyA');
  // Pause/resume via Esc and P.
  await page.keyboard.press('Escape'); await page.waitForTimeout(120);
  check(`${tag} Esc pauses`, await page.evaluate(() => EH.Game.paused && document.getElementById('pause').classList.contains('show')));
  await page.keyboard.press('KeyP'); await page.waitForTimeout(120);
  check(`${tag} P resumes`, await page.evaluate(() => !EH.Game.paused));
  // Quality switch mid-run preserves state.
  const before = await page.evaluate(() => ({ inv: { ...EH.Game.state.inventory }, day: EH.Game.state.day }));
  await page.selectOption('#qualitySel', 'low'); await page.waitForTimeout(150);
  const after = await page.evaluate(() => ({ inv: { ...EH.Game.state.inventory }, day: EH.Game.state.day, q: EH.Game.state.quality }));
  check(`${tag} quality switch keeps state`, JSON.stringify(before) === JSON.stringify({ inv: after.inv, day: after.day }) && after.q === 'low');
  await page.selectOption('#qualitySel', 'high');
  check(`${tag} zero page errors`, errs.length === 0, errs.join(';'));
  await page.close();
}

// Deep control checks at 1280x720 on staged scenes.
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.goto(`${base}?shot=build&seed=7`); await page.waitForTimeout(900);
// Ghost spawns beside the keeper when armed by keyboard before any mouse move.
await page.evaluate(() => { EH.Input.pointerSeen = false; EH.Input.pointerWorld = { x: 0, y: 0 }; });
await page.keyboard.press('Digit2'); await page.waitForTimeout(200);
const ghostD = await page.evaluate(() => { const S = EH.Game.state; return S.ghost ? Math.hypot(S.ghost.x - S.player.x, S.ghost.y - S.player.y) : -1; });
check('keyboard-armed ghost spawns beside keeper (polish fix)', ghostD > 0 && ghostD < 140, `dist=${Math.round(ghostD)}`);
await page.keyboard.press('Escape'); await page.waitForTimeout(100);
check('Esc cancels build mode first', await page.evaluate(() => !EH.Game.state.buildMode && !EH.Game.paused));
// Button blur: click mute, focus must leave the button; Enter must not re-press it.
await page.click('#muteBtn'); await page.waitForTimeout(100);
const focusAfter = await page.evaluate(() => document.activeElement.id || document.activeElement.tagName);
const labelAfterClick = await page.evaluate(() => document.getElementById('muteBtn').textContent);
await page.keyboard.press('Enter'); await page.waitForTimeout(120);
const labelAfterEnter = await page.evaluate(() => document.getElementById('muteBtn').textContent);
check('clicked button gives up focus (polish fix)', focusAfter !== 'muteBtn', `focus=${focusAfter}`);
check('Enter does not re-press the mute button', labelAfterClick === labelAfterEnter, `${labelAfterClick} -> ${labelAfterEnter}`);
await page.click('#muteBtn'); // sound back on
// Mouse placement deducts exactly once.
const s0 = await page.evaluate(() => ({ n: EH.Game.state.structures.length, wood: EH.Game.state.inventory.wood, stone: EH.Game.state.inventory.stone }));
await page.keyboard.press('Digit1'); await page.waitForTimeout(120);
await page.mouse.move(420, 560); await page.waitForTimeout(120);
await page.mouse.click(420, 560); await page.waitForTimeout(200);
const s1 = await page.evaluate(() => ({ n: EH.Game.state.structures.length, wood: EH.Game.state.inventory.wood, stone: EH.Game.state.inventory.stone }));
check('one click = one campfire, exact cost once', s1.n === s0.n + 1 && s1.wood === s0.wood - 5 && s1.stone === s0.stone - 2, JSON.stringify({ s0, s1 }));
check('desktop deep checks: zero page errors', errs.length === 0, errs.join(';'));
await page.close();
await browser.close(); server.close();
console.log(`DESKTOP CONTROLS: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);

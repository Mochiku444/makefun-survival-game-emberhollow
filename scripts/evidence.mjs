// Evidence frames for the bug-fix report (emulated devices).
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
const out = join(root, 'qa-evidence');
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ['--use-gl=swiftshader'] });

// 390x844: build ghost under the finger mid-drag (touch emulation)
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(`${base}?shot=build&seed=7`); await page.waitForTimeout(900);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 120, y: 640, id: 1 }] });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 170, y: 590, id: 1 }] });
  await page.waitForTimeout(250);
  await page.screenshot({ path: join(out, 'touch-build-ghost-390x844.jpg'), type: 'jpeg', quality: 82 });
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach(); await ctx.close();
}
// 320x568: stressed HUD labels, no overflow
{
  const ctx = await browser.newContext({ viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(base); await page.tap('#startBtn'); await page.waitForTimeout(350);
  await page.evaluate(() => {
    document.getElementById('dayLabel').textContent = 'Day 12 · Afternoon';
    document.getElementById('nightLabel').textContent = '🌙 12 · 👻 99';
  });
  await page.screenshot({ path: join(out, 'hud-320x568.jpg'), type: 'jpeg', quality: 82 });
  await ctx.close();
}
// 360x800: long toast above the touch buttons
{
  const ctx = await browser.newContext({ viewport: { width: 360, height: 800 }, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  await page.goto(base); await page.tap('#startBtn'); await page.waitForTimeout(350);
  await page.evaluate(() => EH.Game.say('Dawn of day 2 — you kept the hollow another night'));
  await page.waitForTimeout(200);
  await page.screenshot({ path: join(out, 'toast-360x800.jpg'), type: 'jpeg', quality: 82 });
  await ctx.close();
}
await browser.close(); server.close();
console.log('evidence captured');

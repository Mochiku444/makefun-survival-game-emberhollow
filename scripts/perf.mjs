// EMBERHOLLOW desktop performance probe: FPS on the heaviest scene
// (night, veil + light holes) at the three target resolutions, plus
// console and network discipline while playing.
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
for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  const errors = [], warnings = [];
  let requests = 0;
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); if (m.type() === 'warning') warnings.push(m.text()); });
  page.on('request', () => requests++);
  await page.goto(`${base}?shot=night&seed=7`);
  await page.waitForTimeout(1200);
  const atLoad = requests;
  const fps = await page.evaluate(() => new Promise((res) => {
    let frames = 0; const t0 = performance.now();
    const tick = () => { frames++; if (performance.now() - t0 < 4000) requestAnimationFrame(tick); else res(frames / ((performance.now() - t0) / 1000)); };
    requestAnimationFrame(tick);
  }));
  // Keep playing (movement keys) for 3 more seconds: no new requests allowed.
  await page.keyboard.down('KeyD');
  await page.waitForTimeout(3000);
  await page.keyboard.up('KeyD');
  console.log(`${w}x${h}: fps=${fps.toFixed(1)} errors=${errors.length} warnings=${warnings.length} requests total=${requests} (after load: ${requests - atLoad})`);
  await page.close();
}
await browser.close(); server.close();

// Guard: the device dock's two chips do what they say. "Back to player" takes the file back to its player without pausing
// it; "Close mini player and pause" pauses the file, dismisses the dock and leaves it dismissed until the next file.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    await p.setInputFiles('#lpFile', '/tmp/fixture-30s.mp4');
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 3; v.play().catch(() => {}); });
    await p.waitForTimeout(700);
    const state = () => p.evaluate(() => {
      const w = document.getElementById('lpViewWrap'), v = document.getElementById('lpVideo'), r = w.getBoundingClientRect();
      const close = document.getElementById('lpMiniClose447'), back = document.getElementById('lpMiniBack447');
      const cr = close ? close.getBoundingClientRect() : null;
      return { docked: w.classList.contains('lpMini447'), paused: v.paused, ended: v.ended,
        wrap: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
        inView: r.bottom > 0 && r.top < innerHeight,
        chips: { close: !!close, closeRect: cr ? [Math.round(cr.width), Math.round(cr.height)] : null,
          closeLabel: close ? close.getAttribute('aria-label') : '', back: !!back,
          backLabel: back ? back.getAttribute('aria-label') : '' } };
    });
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    const docked = await state();
    if (!docked.docked) { fail('the device dock did not dock: ' + JSON.stringify(docked)); return; }
    if (!docked.chips.close || !docked.chips.closeRect || docked.chips.closeRect[0] < 20 || docked.chips.closeRect[1] < 20) {
      fail('the close chip is not on the user path: ' + JSON.stringify(docked.chips)); return;
    }
    if (!docked.chips.back) { fail('the bar carries no back chip: ' + JSON.stringify(docked.chips)); return; }
    if (!/Close mini player and pause/.test(docked.chips.closeLabel)) { fail('the close chip does not name what it does: ' + docked.chips.closeLabel); return; }
    if (!/Back to the file player/.test(docked.chips.backLabel)) { fail('the back chip does not name what it does: ' + docked.chips.backLabel); return; }
    console.log('reachable: dock ' + JSON.stringify(docked.wrap) + ' with chips ' + JSON.stringify(docked.chips.closeRect));

    // 1. back chip: undocks, the player is back in view, and the file keeps playing
    await p.evaluate(() => document.getElementById('lpMiniBack447').click());
    await p.waitForTimeout(1600);
    const afterBack = await state();
    if (afterBack.docked) { fail('the back chip left the dock docked: ' + JSON.stringify(afterBack)); return; }
    if (!afterBack.inView) { fail('the back chip did not bring the player back into view: ' + JSON.stringify(afterBack.wrap)); return; }
    if (afterBack.paused) { fail('the back chip paused a file that was playing - it only promises to go back'); return; }

    // 2. close chip: pauses, dismisses, and stays dismissed
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    const reDocked = await state();
    if (!reDocked.docked) { fail('the dock did not come back after scrolling away again: ' + JSON.stringify(reDocked)); return; }
    if (reDocked.paused) { fail('the file is already paused, so the close chip cannot be measured'); return; }
    await p.evaluate(() => document.getElementById('lpMiniClose447').click());
    await p.waitForTimeout(900);
    const afterClose = await state();
    if (!afterClose.paused) { fail('the close chip says "Close mini player and pause" but the file kept playing: ' + JSON.stringify(afterClose)); return; }
    if (afterClose.docked) { fail('the close chip left the dock docked: ' + JSON.stringify(afterClose)); return; }
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1400);
    const afterScroll = await state();
    if (afterScroll.docked) { fail('the dock came back after the close chip dismissed it: ' + JSON.stringify(afterScroll)); return; }
    console.log('PASS back undocks and keeps playing; close pauses and stays dismissed');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });

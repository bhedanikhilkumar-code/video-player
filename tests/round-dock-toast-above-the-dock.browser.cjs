// Guard: with the device dock up, the app's own toast is readable, not painted behind the dock.
// Red on the tip: the dock is a popover (top layer), so the toast sat under the dock's picture.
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
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    const docked = await p.evaluate(() => { const w = document.getElementById('lpViewWrap'); const r = w.getBoundingClientRect(); return { on: w.classList.contains('lpMini447'), rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)] }; });
    if (!docked.on) { fail('the device dock did not dock, so there is nothing to measure: ' + JSON.stringify(docked)); return; }
    console.log('reachable: dock docked at ' + JSON.stringify(docked.rect));
    const m = await p.evaluate(() => {
      const t = document.getElementById('vpToast');
      t.hidden = false; t.textContent = 'Dock check: this line should be readable'; t.style.opacity = '';
      const r = t.getBoundingClientRect(), w = document.getElementById('lpViewWrap'), wr = w.getBoundingClientRect();
      return { toast: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
        dock: [Math.round(wr.left), Math.round(wr.top), Math.round(wr.width), Math.round(wr.height)],
        overlap: !(r.bottom <= wr.top || r.top >= wr.bottom || r.right <= wr.left || r.left >= wr.right),
        lift: getComputedStyle(document.documentElement).getPropertyValue('--lpDockLift447').trim() };
    });
    console.log('toast ' + JSON.stringify(m.toast) + ' dock ' + JSON.stringify(m.dock) + ' overlap=' + m.overlap + ' lift=' + JSON.stringify(m.lift));
    if (m.overlap) { fail('the toast sits under the dock: toast ' + JSON.stringify(m.toast) + ' overlaps dock ' + JSON.stringify(m.dock)); return; }
    if (m.toast[1] + m.toast[3] > m.dock[1] + 1) { fail('the toast still reaches into the dock area'); return; }
    console.log('PASS the toast clears the dock and stays readable');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });

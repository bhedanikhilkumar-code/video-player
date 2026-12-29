// Guard: the device dock names the file it is holding, the name stays inside the dock at 320px, and the chips still work.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = process.env.ROOT || process.cwd();
const FILE = process.env.LP_FILE || '/tmp/fixture-30s.mp4';
const fail = (m) => { console.log('FAIL ' + m); process.exitCode = 1; };
(async () => {
  const srv = http.createServer((q, r) => { try { const f = path.join(root, new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); } catch (e) { r.writeHead(404); r.end(); } });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 320, height: 720 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    await p.setInputFiles('#lpFile', FILE);
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2 && v.duration > 1; }, null, { timeout: 30000 });
    await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.currentTime = 3; v.play().catch(() => {}); });
    await p.waitForTimeout(700);
    await p.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await p.waitForTimeout(1500);
    const m = await p.evaluate(() => {
      const w = document.getElementById('lpViewWrap'), bar = document.querySelector('.lpMiniBar447');
      const t = document.getElementById('lpMiniT447'); const wr = w.getBoundingClientRect();
      const tr = t ? t.getBoundingClientRect() : null;
      return { docked: w.classList.contains("lpMini447"), title: t ? t.textContent.trim() : null,
        titleRect: tr ? [Math.round(tr.left), Math.round(tr.top), Math.round(tr.width), Math.round(tr.height)] : null,
        titleInside: tr ? (tr.right <= wr.right + 0.5 && tr.left >= wr.left - 0.5) : false,
        barOverflow: bar ? bar.scrollWidth - bar.clientWidth : null,
        chips: bar ? [...bar.querySelectorAll('button')].map((b) => { const r = b.getBoundingClientRect(); return [b.id, Math.round(r.width), Math.round(r.height)]; }) : [] };
    });
    if (!m.docked) { fail('the device dock did not dock: ' + JSON.stringify(m)); return; }
    if (!m.title) { fail('the dock shows no file name: ' + JSON.stringify(m)); return; }
    if (!/fixture-30s\.mp4$/.test(m.title)) { fail('the dock names "' + m.title + '" instead of the file: ' + JSON.stringify(m)); return; }
    if (!m.titleInside || !m.titleRect || m.titleRect[2] < 40) { fail('the name does not sit inside the dock: ' + JSON.stringify(m)); return; }
    if (m.barOverflow > 0) { fail('the bar overflows the dock at 320px by ' + m.barOverflow + 'px'); return; }
    if (m.chips.length !== 3 || m.chips.some((c) => c[1] < 20 || c[2] < 20)) { fail('a chip lost its size at 320px: ' + JSON.stringify(m.chips)); return; }
    console.log('reachable: dock names "' + m.title + '" at ' + JSON.stringify(m.titleRect) + ', bar overflow ' + m.barOverflow + ', chips ' + JSON.stringify(m.chips));
    console.log('PASS the dock names the file it holds and still fits');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { fail('threw: ' + (e && e.message)); });

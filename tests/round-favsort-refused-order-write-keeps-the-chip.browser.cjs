// The favourites view-order chip: a refused write leaves its label where it was.
//
// Measured on the tip with localStorage.setItem throwing for vp-favsort.v1 and vp-library.v1: each press walked the chip's
// own label forward - "Sort: Newest" -> "Sort: A to Z" -> "Sort: Top rated" - while vp-favsort.v1 stayed null and the note
// said the save was refused, so the chip named two orders it never had and a reload put the label back.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      const titles = ['Delta', 'Alpha', 'Foxtrot', 'Bravo', 'Echo', 'Charlie'];
      const c = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789_-';
      const mk = (p) => titles.map((t, i) => { let id = p; for (let k = 0; k < 10; k++) id += c[(i * 7 + k * 3) % 62]; return { id: id, title: t, ts: Date.now() - i * 1000 }; });
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: mk('f'), queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const before = await p.evaluate(() => {
      const b = document.getElementById('favSortBtn');
      return { label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '', key: localStorage.getItem('vp-favsort.v1') };
    });
    assert.ok(before.label, 'favSortBtn is on the page');
    const after = await p.evaluate(async () => {
      const orig = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1' || k === 'vp-favsort.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
      const out = [];
      for (let i = 0; i < 2; i++) {
        document.getElementById('favSortBtn').click();
        await new Promise((r) => setTimeout(r, 1100));
        const b = document.getElementById('favSortBtn'), t = document.getElementById('vpToast');
        out.push({ label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '', key: localStorage.getItem('vp-favsort.v1'), toast: t ? t.textContent.trim() : '' });
      }
      Storage.prototype.setItem = orig;
      return out;
    });
    assert.equal(after[0].label, before.label, 'the label is unchanged after the first refused press: ' + JSON.stringify(after[0]));
    assert.equal(after[1].label, before.label, 'the label is unchanged after the second refused press: ' + JSON.stringify(after[1]));
    assert.equal(after[1].aria, before.aria, 'the aria-label is unchanged too');
    assert.equal(after[1].key, before.key, 'vp-favsort.v1 gained nothing');
    assert.ok(/could not save|storage/i.test(after[1].toast), 'the page says the save was refused: ' + JSON.stringify(after[1].toast));
    console.log('round-favsort ok: two refused presses left the favourites view-order chip where it was');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-favsort FAIL: ' + (e && e.message)); process.exit(1); });

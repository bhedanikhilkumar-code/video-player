// Round (w6): three sort chips, one helper - a refused write leaves each chip where it was.
//
// Measured on 367a80cb with Storage.prototype.setItem throwing for the library and the sort stores (the quota-full
// shape): the queue chip was fixed by round 14385, but the favourites chip and the Watch later chip still walked
// their own labels forward ("Sort A to Z" -> "Sort: A to Z") while vp-sortaz5646.v1 stayed null and the note said the
// save was refused - so each claimed a mode it never had, and a reload put the label back.
//
// This guard names all three chips and holds the same three things for each: the label and aria-label it started
// with, no value in either sort store, and the page saying the save was refused.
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
      const mk = (pre) => titles.map((t, i) => { let id = pre; for (let k = 0; k < 10; k++) id += c[(i * 7 + k * 3) % 62]; return { id: id, title: t }; });
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: mk('f'), queue: mk('q'), later: mk('l') }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    // The queue chip lives behind the queue panel; the other two are on the library card.
    await p.evaluate(() => { window.vpConfirm = async () => true; const b = document.getElementById('queueBtn'); if (b) b.click(); });
    await p.waitForTimeout(500);

    const read = (id) => p.evaluate((id) => {
      const b = document.getElementById(id), t = document.getElementById('vpToast');
      return { label: b ? b.textContent.trim() : 'absent', aria: b ? (b.getAttribute('aria-label') || '') : '',
               sortaz: localStorage.getItem('vp-sortaz5646.v1'), qsort: localStorage.getItem('vp-qsort5648.v1'),
               toast: t ? t.textContent.trim() : '' };
    }, id);

    for (const id of ['sortAzQueueBtn', 'favSortAzBtn', 'laterSortAzBtn']) {
      const before = await read(id);
      assert.notEqual(before.label, 'absent', id + ' is on the page');
      const after = await p.evaluate(async (id) => {
        const orig = Storage.prototype.setItem;
        const blocked = { 'vp-library.v1': 1, 'vp-qsort5648.v1': 1, 'vp-sortaz5646.v1': 1 };
        Storage.prototype.setItem = function (k, v) { if (blocked[k]) throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
        const out = [];
        // Round 16149 (w3-storage): the toast was read at exactly 1200 ms after each press, and the app repaints that element
        // between two refusals - measured, the first press leaves "Could not save: browser storage is full or blocked..."
        // and by 1200 ms after the second press the element is classed "show vp-drain" with an EMPTY text, so the guard
        // reported that the page said nothing. What the page said is collected over a short window instead of at one
        // instant, and the empty instant is not a verdict.
        const saidIn = async (ms) => {
          let said = '';
          for (let k = 0; k < Math.ceil(ms / 150); k++) {
            await new Promise((r) => setTimeout(r, 150));
            const tt = document.getElementById('vpToast');
            const tx = tt ? tt.textContent.trim() : '';
            if (tx) { said = tx; break; }
          }
          return said;
        };
        for (let i = 0; i < 2; i++) {
          const b = document.getElementById(id); if (b) b.click();
          const said = await saidIn(2000);
          await new Promise((r) => setTimeout(r, 200));
          const el = document.getElementById(id), t = document.getElementById('vpToast');
          out.push({ label: el ? el.textContent.trim() : 'absent', aria: el ? (el.getAttribute('aria-label') || '') : '',
                     sortaz: localStorage.getItem('vp-sortaz5646.v1'), qsort: localStorage.getItem('vp-qsort5648.v1'),
                     toast: said || (t ? t.textContent.trim() : '') });
        }
        Storage.prototype.setItem = orig;
        return out;
      }, id);
      assert.equal(after[0].label, before.label, id + ': the label is unchanged after the first refused press: ' + JSON.stringify(after[0]));
      assert.equal(after[1].label, before.label, id + ': the label is unchanged after the second refused press: ' + JSON.stringify(after[1]));
      assert.equal(after[1].aria, before.aria, id + ': the aria-label is unchanged too');
      assert.equal(after[1].sortaz, before.sortaz, id + ': the A-Z store gained nothing');
      assert.equal(after[1].qsort, before.qsort, id + ': the queue sort store gained nothing');
      assert.ok(/could not save|storage/i.test(after[1].toast), id + ': the page says the save was refused: ' + JSON.stringify(after[1].toast));
      console.log('sort3 ok for ' + id + ': ' + JSON.stringify(before.label));
    }
    console.log('round-sort3 ok: three chips, two refused presses each, no chip claimed a mode it never had');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('round-sort3 FAIL: ' + (e && e.message)); process.exit(1); });

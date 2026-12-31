// Round 14385 (w6): a refused sort write leaves the queue's Sort A-Z chip where it was.
//
// Measured on 7121617db with setItem throwing for vp-library.v1, vp-qsort5648.v1 and vp-sortaz5646.v1 (the quota-full
// shape): each press walked the chip's own label forward - "Sort A to Z" -> "Sort: A to Z . after current" -> "Sort: Z to A
// . after current" - while both sort stores stayed null and the page said "Could not save...". After a reload the label was
// back to "Sort A to Z", so the chip had claimed two modes it never had.
//
// What this guard holds, after two refused presses:
//   the label and aria-label are the ones it started with
//   neither sort store gained a value
//   the page says the save was refused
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
      const q = [];
      for (let i = 0; i < 6; i++) { let id = 'q'; for (let k = 0; k < 10; k++) id += c[(i * 7 + k * 3) % 62]; q.push({ id: id, title: titles[i] }); }
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: q, later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    await p.evaluate(() => { window.vpConfirm = async () => true; document.getElementById('queueBtn').click(); });
    await p.waitForTimeout(400);

    const read = () => p.evaluate(() => {
      const b = document.getElementById('sortAzQueueBtn');
      const t = document.getElementById('vpToast');
      return { label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '',
               qsort: localStorage.getItem('vp-qsort5648.v1'), sortaz: localStorage.getItem('vp-sortaz5646.v1'),
               toast: t ? t.textContent.trim() : '' };
    });

    const before = await read();
    const after = await p.evaluate(async () => {
      const orig = Storage.prototype.setItem;
      const blocked = { 'vp-library.v1': 1, 'vp-qsort5648.v1': 1, 'vp-sortaz5646.v1': 1 };
      Storage.prototype.setItem = function (k, v) { if (blocked[k]) throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
      const out = [];
      for (let i = 0; i < 2; i++) {
        document.getElementById('sortAzQueueBtn').click();
        await new Promise((r) => setTimeout(r, 1200));
        const b = document.getElementById('sortAzQueueBtn'), t = document.getElementById('vpToast');
        out.push({ label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '',
                   qsort: localStorage.getItem('vp-qsort5648.v1'), sortaz: localStorage.getItem('vp-sortaz5646.v1'),
                   toast: t ? t.textContent.trim() : '' });
      }
      Storage.prototype.setItem = orig;
      return out;
    });

    assert.equal(after[0].label, before.label, 'the label is unchanged after the first refused press: ' + JSON.stringify(after[0]));
    assert.equal(after[1].label, before.label, 'the label is unchanged after the second refused press: ' + JSON.stringify(after[1]));
    assert.equal(after[1].aria, before.aria, 'the aria-label is unchanged too');
    assert.equal(after[1].qsort, null, 'no queue sort mode was stored');
    assert.equal(after[1].sortaz, null, 'no A-Z mode was stored');
    assert.ok(/could not save|storage/i.test(after[1].toast), 'the page says the save was refused: ' + JSON.stringify(after[1].toast));

    console.log('round14385 ok: two refused presses left the Sort A-Z chip, its stores and the note agreeing');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('round14385 FAIL: ' + (e && e.message)); process.exit(1); });

// The two view-order chips makeSortBtn builds - Watch later's and Recently watched's - keep their label when the store refuses.
//
// Measured on the tip with localStorage.setItem throwing for vp-latersort.v1, vp-histsort.v1 and vp-library.v1: each press
// walked the chip's own label forward ("Sort: Newest" -> "Sort: A to Z" -> "Sort: Top rated") while both sort stores stayed
// null and the note said the save was refused, because makeSortView's toggle() moved the mode and dropped the writer's answer.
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
      const mk = (p) => titles.map((t, i) => { let id = p; for (let k = 0; k < 10; k++) id += c[(i * 7 + k * 3) % 62]; return { id: id, title: t, ts: Date.now() - i * 1000, done: false }; });
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: mk('h'), favs: [], queue: [], later: mk('l') }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    for (const [id, key] of [['lhLaterSortBtn', 'vp-latersort.v1'], ['lhHistSortBtn', 'vp-histsort.v1']]) {
      const before = await p.evaluate(({ id, key }) => {
        const b = document.getElementById(id);
        return b ? { label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '', key: localStorage.getItem(key) } : null;
      }, { id, key });
      assert.ok(before, id + ' is on the page');
      const after = await p.evaluate(async ({ id, key }) => {
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1' || k === key) throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
        const out = [];
        // Round 16155 (w3-storage): the toast was read at exactly 1100 ms after each press, and the app repaints that element
        // between two refusals - measured on the sibling guard round-sort3: the first press leaves "Could not save: browser
        // storage is full or blocked...", and by the second read the element is classed "show vp-drain" with an EMPTY text
        // (its opacity is 0 at that instant, so nothing blank is painted). What the page said is collected over a short
        // window instead of at one instant, and the empty instant is not a verdict.
        // Round 17050 (w16): the first non-empty note is not the answer - the Low-end offer is already on the line when the
        // press lands and holds it for twelve seconds, so the read took the offer and called the refusal missing. Measured
        // on the base: offer at 0 ms, "Could not save: browser storage is full or blocked." at 1198 ms, the offer back at
        // 7338 ms. The refusal takes the line at once when it is raised, so the read waits for a note that says the save was
        // refused and keeps the last note it saw for the message.
        const saidIn = async (ms) => {
          let said = '';
          for (let k = 0; k < Math.ceil(ms / 150); k++) {
            await new Promise((r) => setTimeout(r, 150));
            const tt = document.getElementById('vpToast');
            const tx = tt ? tt.textContent.trim() : '';
            if (tx) said = tx;
            if (/could not save|not saved|storage/i.test(tx)) break;
          }
          return said;
        };
        for (let i = 0; i < 2; i++) {
          document.getElementById(id).click();
          const said = await saidIn(2000);
          await new Promise((r) => setTimeout(r, 200));
          const b = document.getElementById(id), t = document.getElementById('vpToast');
          out.push({ label: b.textContent.trim(), aria: b.getAttribute('aria-label') || '', key: localStorage.getItem(key), toast: said || (t ? t.textContent.trim() : '') });
        }
        Storage.prototype.setItem = orig;
        return out;
      }, { id, key });
      assert.equal(after[0].label, before.label, id + ': the label is unchanged after the first refused press: ' + JSON.stringify(after[0]));
      assert.equal(after[1].label, before.label, id + ': the label is unchanged after the second refused press: ' + JSON.stringify(after[1]));
      assert.equal(after[1].aria, before.aria, id + ': the aria-label is unchanged too');
      assert.equal(after[1].key, before.key, id + ': ' + key + ' gained nothing');
      assert.ok(/could not save|storage/i.test(after[1].toast), id + ': the page says the save was refused: ' + JSON.stringify(after[1].toast));
      console.log('sortview ok for ' + id + ': ' + JSON.stringify(before.label));
    }
    console.log('round-sortview ok: two view-order chips, two refused presses each, no chip claimed a mode it never had');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-sortview FAIL: ' + (e && e.message)); process.exit(1); });

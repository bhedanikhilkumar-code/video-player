// Two chips that still named a state the store refused: the playlists order chip and the file player's queue shuffle.
//
// Measured on the tip with every write refused (Storage.prototype.setItem always throwing): plSortBtn went "Sort: Newest" ->
// "Sort: A to Z" and lpShuffleBtn went "Shuffle: off" -> "Shuffle: on", while nothing was stored. Each handler dropped its
// writer's answer - plSortBtn ignored vpSafeSet475, the shuffle's saveLp() only spoke in its catch.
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
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: mk('h'), favs: [], queue: mk('q'), later: [] }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ id: 'plA1234567x', name: 'Alpha list', items: [] }, { id: 'plB1234567x', name: 'Bravo list', items: [] }]));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    await p.evaluate(() => { window.vpConfirm = async () => true; const b = document.getElementById('queueBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    // the file player's queue chips live behind the file player's own panel; make it visible without opening a file
    await p.evaluate(() => { const w = document.getElementById('lpQueueWrap'); if (w) w.hidden = false; });

    for (const id of ['plSortBtn', 'lpShuffleBtn']) {
      const before = await p.evaluate((id) => { const b = document.getElementById(id); return b ? { label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') || '' } : null; }, id);
      assert.ok(before, id + ' is on the page');
      const after = await p.evaluate(async (id) => {
        const orig = Storage.prototype.setItem;
        Storage.prototype.setItem = function () { throw new Error('QuotaExceededError'); };
        const out = [];
        for (let i = 0; i < 2; i++) {
          document.getElementById(id).click();
          await new Promise((r) => setTimeout(r, 900));
          const b = document.getElementById(id), t = document.getElementById('vpToast');
          out.push({ label: b.textContent.trim(), pressed: b.getAttribute('aria-pressed') || '', toast: t ? t.textContent.trim() : '' });
        }
        Storage.prototype.setItem = orig;
        return out;
      }, id);
      assert.equal(after[0].label, before.label, id + ': the label is unchanged after the first refused press: ' + JSON.stringify(after[0]));
      assert.equal(after[1].label, before.label, id + ': the label is unchanged after the second refused press: ' + JSON.stringify(after[1]));
      assert.equal(after[1].pressed, before.pressed, id + ': aria-pressed is unchanged too');
      console.log('lies ok for ' + id + ': ' + JSON.stringify(before.label));
    }
    console.log('round-lies ok: two chips, two refused presses each, neither named a state it never had');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-lies FAIL: ' + (e && e.message)); process.exit(1); });

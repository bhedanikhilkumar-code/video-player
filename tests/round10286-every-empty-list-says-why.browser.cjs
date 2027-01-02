// Round 10286 (worker 5, empty states): every empty list says why it is empty.
//
// A list that draws nothing and says nothing reads as a list that failed to load. Each card in this app has its own empty
// sentence, and a card with nothing to show should show exactly one of them rather than an empty box.
//
// The state is set, not reached: the library section is collapsed at boot and this harness has no network, so the test
// opens the panel with the app's own window.vpExpandSection. The store is empty on purpose - that is the state being
// measured - and it is written straight into vp-library.v1 because the backup import normalises what it takes.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LISTS = ['queueList', 'favList', 'laterList', 'histList', 'plList'];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(500);

    const state = await p.evaluate((ids) => {
      const vis = (el) => { if (!el) return false; const cs = getComputedStyle(el); return el.getClientRects().length > 0 && cs.display !== 'none'; };
      return ids.map((id) => { const ul = document.getElementById(id);
        if (!ul) return { id, absent: true };
        return { id, listShown: vis(ul),
          rows: [...ul.querySelectorAll('.lib-item')].filter(vis).length,
          sentences: [...ul.querySelectorAll('.lib-empty')].filter(vis).map((e) => (e.textContent || '').trim()).filter(Boolean) };
      });
    }, LISTS);

    state.forEach((s) => {
      assert.equal(s.absent, undefined, s.id + ' is on the page');
      assert.equal(s.listShown, true, s.id + ' is shown with an empty store');
      assert.equal(s.rows, 0, s.id + ' has no rows in an empty store: ' + s.rows);
      assert.equal(s.sentences.length, 1, s.id + ' says exactly one thing about being empty: ' + JSON.stringify(s.sentences));
      assert.ok(s.sentences[0].length > 10, s.id + ' sentence is a sentence, not a stub: "' + s.sentences[0] + '"');
    });

    const hidden = await p.evaluate(() => ['archList388', 'continueList'].map((id) => { const el = document.getElementById(id);
      if (!el) return { id, absent: true }; const cs = getComputedStyle(el); return { id, shown: el.getClientRects().length > 0 && cs.display !== 'none' }; }));
    hidden.forEach((h) => { if (!h.absent) assert.equal(h.shown, false, h.id + ' is not shown as an empty box when it has nothing: ' + JSON.stringify(h)); });

    console.log('ok: ' + state.map((s) => s.id + ' -> "' + s.sentences[0].slice(0, 28) + '..."').join(' | '));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

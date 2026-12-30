// GUARD-BUDGET: 90 s - one load, one card read at 2026-12-28 00:5x.
// Round 15112 (lane queue): the timestamped notes library promises every video and draws 40 of them, while its four
// siblings say how many they show ("Showing 40 of 45 videos with a note."). Measured against the store, not the rows.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/gatedeps/node_modules/playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
  for (const t of tries) { try { return require(t); } catch (e) {} }
  throw new Error('playwright not found - set VP_PLAYWRIGHT to the playwright package this box has');
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const ctx = await br.newContext();
    const p = await ctx.newPage({ viewport: { width: 1280, height: 1400 } }); p.setDefaultTimeout(40000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    // hand-written store: a timestamped note is written on a playing video, which this harness cannot load
    await p.evaluate(() => {
      localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [] }));
      const store = {};
      for (let i = 0; i < 45; i++) {
        const id = ('vid' + String(i).padStart(8, '0')).slice(0, 11);
        store[id] = [{ t: 5 + i, x: 'a' + i }, { t: 9 + i, x: 'b' + i }];
      }
      localStorage.setItem('vp-tnotes306.v1', JSON.stringify(store));
    });
    await p.goto(origin + '/?s=' + Date.now(), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1800);
    await p.evaluate(() => { const c = document.getElementById('tnoteLibCard382'); if (c) { c.open = true; c.dispatchEvent(new Event('toggle')); } });
    await p.waitForTimeout(400);
    const got = await p.evaluate(() => {
      const store = (() => { try { return JSON.parse(localStorage.getItem('vp-tnotes306.v1') || 'null'); } catch (e) { return null; } })();
      const total = store && typeof store === 'object' ? Object.keys(store).length : -1;
      const box = document.getElementById('tnoteLibList382');
      const rows = box ? box.querySelectorAll('.row').length : -1;
      const card = document.getElementById('tnoteLibCard382');
      return { total, rows, said: card ? (card.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    assert.equal(got.total, 45, 'the store holds 45 videos with a note at a time: ' + got.total);
    assert.equal(got.rows, 40, 'the card draws 40 of them: ' + got.rows);
    assert.match(got.said, /Showing 40 of 45 videos with a note at a time\./, 'and it says so, the way its four siblings do: ' + got.said.slice(0, 220));
    console.log('PASS the timestamped notes library says how many it shows: ' + JSON.stringify({ total: got.total, rows: got.rows, line: got.said.slice(0, 80) }));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

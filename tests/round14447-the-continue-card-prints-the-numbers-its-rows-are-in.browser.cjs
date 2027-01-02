// GUARD-BUDGET: 35 s - measured 10 to 15 s on this box in the lane's own runs at 2026-12-26 01:20, with a second
// browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14447 (lane w27): the Continue card's numbers are the ones its rows are in.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): a history row at 120 s of 600 draws "2:00 / 10:00 · 8 min
// left", one at 60 s of 900 draws "1:00 / 15:00 · 14 min left", and the line above them reads "Total left: 22 min ·
// 2 videos" - the two rows' own leftovers added up.
//
// The guard reads the rows' words and the total, so a position, a duration, a leftover or a total that drifts from the
// store fails here.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  // Round 17152 (w14): the guard asks its own box for playwright first and only then the package the lane points at. The
  // /tmp path of another lane used to be here, so a rebuilt box died on the require and a landing called the guard red
  // over a library it never had. Missing is a skip now, not a red.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) { try { return require(t); } catch (e) {} }
  console.error('skip: playwright is not installed on this box and VP_PLAYWRIGHT names nothing usable');
  process.exit(2);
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const hist = [
    { id: 'a0000000001', title: 'Halfway clip', dur: 600, ts: now - 1000, t: 120 },
    { id: 'a0000000003', title: 'Just started clip', dur: 900, ts: now - 3000, t: 60 },
  ];
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((hist) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist })); }, hist);
    await p.goto(origin + '/?cb=w27contnums' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
    const card = await p.evaluate(() => {
      const ul = document.getElementById('continueList');
      const rows = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
        .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      const line = document.getElementById('contTime');
      return { rows, line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    assert.equal(card.rows.length, 2, 'both unfinished videos are on the card: ' + JSON.stringify(card.rows));
    assert.match(card.rows[0], /Halfway clip/, 'the first row is the halfway one: ' + card.rows[0]);
    assert.match(card.rows[0], /2:00 \/ 10:00 · 8 min left/, 'and it prints 2:00 of 10:00 with 8 min left: ' + card.rows[0]);
    assert.match(card.rows[1], /Just started clip/, 'the second row is the one just started: ' + card.rows[1]);
    assert.match(card.rows[1], /1:00 \/ 15:00 · 14 min left/, 'and it prints 1:00 of 15:00 with 14 min left: ' + card.rows[1]);
    assert.match(card.line, /^Total left: 22 min · 2 videos · done by \d/, 'the line names the total and the count: ' + card.line);
    console.log('PASS the card prints each row\'s position, length and leftover, and the total of them\n  '
      + card.rows.join('\n  ') + '\n  ' + card.line);
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });

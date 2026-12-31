// GUARD-BUDGET: 90 s - measured 37 s on this box on 2026-12-31 07:4x with the landing load on it (the old 35 s came from
// a 12-15 s run at 2026-12-26 04:3x); the number is the measurement plus a margin, not the measurement.
// Round 16931 (lane w27) repair: the line now ends " in total" ("1 unwatched · 10 min in total"), so the pin reads the
// numbers it always meant and lets that suffix be there or not; the behaviour it pins is unchanged.
// Round 14548 (lane w27): the unwatched count reads the same two places the row badge does.
//
// Measured on the tip (2026-12-26, app-1.44a166bc93.js): a Watch later row carrying its own done flag drew the badge
// "Watched", and the line above it still counted that row: "Watch later 2 unwatched . 15 min" over two rows, one of them
// badged watched - and its minutes were in the 15. The row badge asks two questions (the item's own flag, then Recently
// watched); the count asked only the second. The row's own Mark-watched chip writes a history row, so this is the one
// place the two readers disagree: a row the card calls watched, counted as unwatched on the same screen.
//
// The guard reads the screen: the badge on the row, and the count and time above it. The control has no such row, and the
// same two videos must then count two.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  // Fleet line (1 Jan): ask THIS box for playwright first, then VP_PLAYWRIGHT - never another lane's path (/tmp/vbr-fast, /tmp/gatedeps),
  // which does not exist on a rebuilt box and used to stop a landing with "guard could not run". A missing library is a SKIP, not a red:
  // exit 2 says "this box cannot run me", so the gate reads it as skipped instead of blaming the app.
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const row = (id, title, dur, done) => { const o = { id, title, dur, ts: now - 1000 }; if (done) o.done = true; return o; };
  const boot = async (cb, later, hist) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: d.later, favs: [], hist: d.hist || [] }));
    }, { later, hist });
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
  };
  const read = () => p.evaluate(() => {
    const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = Array.from(document.querySelectorAll('#laterList li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
      .map((li) => ({ text: (li.textContent || '').replace(/\s+/g, ' ').trim(), watched: !!li.querySelector('.watched-badge') }));
    return { head: words(document.getElementById('lhLater')), rows };
  });
  try {
    await boot('w27unwatched1' + Date.now(), [row('a0000000011', 'already watched', 300, true), row('a0000000012', 'still to watch', 600)]);
    const mixed = await read();
    assert.equal(mixed.rows.length, 2, 'two saved videos must draw two rows - the card drew ' + mixed.rows.length);
    assert.equal(mixed.rows.filter((r) => r.watched).length, 1,
      'the row carrying its own watched flag must carry the badge - the rows read ' + JSON.stringify(mixed.rows.map((r) => r.text.slice(0, 40))));
    assert.match(mixed.head, /^Watch later1 unwatched · 10 min( in total)?$/,
      'a row the card badges Watched is not unwatched, and its minutes are not unwatched time - the line read "' + mixed.head + '"');

    await boot('w27unwatchedHist' + Date.now(), [row('a0000000011', 'one', 300), row('a0000000012', 'two', 600)], [{ id: 'a0000000011', title: 'one', dur: 300, ts: now - 500, t: 0, done: true }]);
    const fromHist = await read();
    assert.equal(fromHist.rows.filter((r) => r.watched).length, 1, 'the row its history entry calls finished must carry the badge');
    assert.match(fromHist.head, /^Watch later1 unwatched · 10 min( in total)?$/,
      'the app own path - a finished history row - must leave one unwatched too - the line read "' + fromHist.head + '"');

    await boot('w27unwatched2' + Date.now(), [row('a0000000011', 'one', 300), row('a0000000012', 'two', 600)]);
    const none = await read();
    assert.equal(none.rows.filter((r) => r.watched).length, 0, 'with no watched row the card must badge none');
    assert.match(none.head, /^Watch later2 unwatched · 15 min( in total)?$/,
      'with nothing watched both rows count - the line read "' + none.head + '"');
    console.log('ok: the count and the badge agree - "' + mixed.head + '" over a badged row, "' + none.head + '" without');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });

// GUARD-BUDGET: 40 s - measured 14 to 19 s on this box in the lane's own runs at 2026-12-26 09:0x; the number is the
// measurement plus a margin, not the measurement.
// Round 14598 (lane w27): a list's own sort chip must not put back the rows the search hid.
//
// Measured on the tip (2026-12-26, app-1.7803fe49c8.js): four videos in Watch later, the library search box holding
// "alpha", and the card drawing one row under the sentence "Showing 1 of 4 . Watch later 1". One tap on the card's own
// "Sort A to Z" chip and the card drew all four rows again - alpha, bravo, mike, zebra - while the box still said
// "alpha" and the sentence still said "Showing 1 of 4". Three rows the search had hidden came back, and the sentence
// over them kept counting one. The queue's sort chip does not do this; the Watch later card's narrow repaint rebuilds
// its rows and never re-runs the search pass, and the app already re-runs that pass after a repaint in Continue
// watching ("so a repaint cannot put the filtered-out videos back on screen").
//
// The guard reads the screen: the rows the card draws, the box's own text, and the sentence above the list. The chip
// still has to sort - clearing the box must show all four in the order the chip chose.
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
  const row = (id, title, dur) => ({ id, title, dur, ts: now - 1000 });
  const later = [
    row('a0000000011', 'zebra clip', 300), row('a0000000012', 'alpha clip', 300),
    row('a0000000013', 'mike clip', 300), row('a0000000014', 'bravo clip', 600),
  ];
  const boot = async (cb) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: d, favs: [], hist: [] }));
    }, later);
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
  };
  // What the screen shows: the rows the card draws (a row hidden by the search has no box), the box's own text, and
  // the sentence the search pass writes above the library.
  const read = () => p.evaluate(() => {
    const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = Array.from(document.querySelectorAll('#laterList li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
      .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim());
    const box = document.getElementById('libSearch');
    const summary = words(document.getElementById('libSearchMsg'));
    const m = /^Showing (\d+) of (\d+)/.exec(summary);
    return { box: box ? box.value : '', summary, shown: m ? Number(m[1]) : null, total: m ? Number(m[2]) : null, rows };
  });
  try {
    await boot('w27sortsearch0' + Date.now());
    const plain = await read();
    assert.equal(plain.rows.length, 4, 'four saved videos with an empty box must draw four rows - the card drew ' + plain.rows.length);

    await p.fill('#libSearch', 'alpha');
    await p.waitForTimeout(1200);
    const searched = await read();
    assert.equal(searched.box, 'alpha', 'the box must hold the word that was typed - it read "' + searched.box + '"');
    assert.equal(searched.rows.length, 1,
      'one of the four titles holds "alpha", so the card must draw one row - it drew ' + searched.rows.length + ': ' + JSON.stringify(searched.rows.map((t) => t.slice(0, 20))));
    assert.match(searched.summary, /^Showing 1 of 4/,
      'the sentence must count the row the box leaves - it read "' + searched.summary + '"');

    // The card's own sort chip: the row it leaves must stay the row the search leaves.
    await p.click('#laterSortAzBtn');
    await p.waitForTimeout(1200);
    const sorted = await read();
    assert.equal(sorted.box, 'alpha', 'the sort chip must not touch the search box - it read "' + sorted.box + '"');
    assert.equal(sorted.rows.length, 1,
      'a sort chip must not put back the rows the search hid - the box said "' + sorted.box + '" and the card drew ' + sorted.rows.length +
      ' rows: ' + JSON.stringify(sorted.rows.map((t) => t.slice(0, 20))));
    assert.ok(/alpha clip/.test(sorted.rows[0] || ''), 'the one row left must be the title that matches the word - it read "' + (sorted.rows[0] || '').slice(0, 40) + '"');
    assert.equal(sorted.shown, sorted.rows.length,
      'the sentence and the rows must agree: the sentence says ' + sorted.shown + ' shown and the card draws ' + sorted.rows.length);

    // A second tap flips the order; the word still holds, so the card still draws one row.
    await p.click('#laterSortAzBtn');
    await p.waitForTimeout(1200);
    const flipped = await read();
    assert.equal(flipped.rows.length, 1, 'the second tap on the same chip must still draw the one row the word leaves - it drew ' + flipped.rows.length);

    // And the chip did sort: clearing the word shows all four, in the order the chip chose (Z to A).
    await p.fill('#libSearch', '');
    await p.waitForTimeout(1200);
    const cleared = await read();
    assert.equal(cleared.rows.length, 4, 'clearing the box must show all four again - it showed ' + cleared.rows.length);
    const order = cleared.rows.map((t) => (/zebra/.test(t) ? 'zebra' : /mike/.test(t) ? 'mike' : /bravo/.test(t) ? 'bravo' : /alpha/.test(t) ? 'alpha' : '?'));
    assert.deepEqual(order, ['zebra', 'mike', 'bravo', 'alpha'],
      'the sort chip must still sort - after two taps the card read ' + JSON.stringify(order));
    console.log('ok: "alpha" left one row and the card\'s sort chip kept it one ("' + sorted.summary + '"); clearing the box showed ' + order.join(', '));
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });

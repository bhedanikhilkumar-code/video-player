// GUARD-BUDGET: 60 s - measured 18 to 25 s on this box in the lane's own runs at 2026-12-27 00:0x; the number is the
// measurement plus a margin, not the measurement.
// Round 14689 (lane w27): every repaint keeps the sentence on the rows the boxes leave.
//
// Measured on the tip (2026-12-27, app-1.44e87c9791.js): five videos in the queue, the queue's own Filter box holding
// "alpha" (two rows, "2 of 5 shown"), the library search box holding "one" - the card draws one row under "Showing 1 of
// 5 . Queue 1". Pressing the queue's own chips breaks that sentence one by one: Sort A to Z, Sort by length, Sort by
// rating and Surprise me each left "Showing 4 of 5 . Queue 4" over the same one row, while the queue's own line still
// said "1 of 5 shown". Each of those handlers reorders the list and repaints the library without re-running the search
// pass, so the sentence keeps the count it took before the queue's filter was applied. A bare input event on the search
// box puts it back, so the repaint is what leaves it wrong.
//
// The guard reads the screen after each press: the rows the card draws, the queue's own line, and the library sentence.
// Each chip still has to do its job - the sort chips must change their own label.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  const tries = [process.env.VP_PLAYWRIGHT, 'playwright', '/tmp/vbr-fast/node_modules/playwright'].filter(Boolean);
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1200 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const row = (id, title, dur) => ({ id, title, dur, ts: now - 1000 });
  const queue = [
    row('b0000000011', 'alpha one', 600), row('b0000000012', 'alpha two', 900), row('b0000000013', 'zebra one', 1200),
    row('b0000000014', 'mike one', 300), row('b0000000015', 'bravo one', 1500),
  ];
  const boot = async (cb) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((d) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: d, favs: [], hist: [], later: [] }));
    }, queue);
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
  };
  const read = () => p.evaluate(() => {
    const words = (el) => (el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '');
    const rows = Array.from(document.querySelectorAll('#queueList li')).filter((li) => li.getClientRects().length && li.classList.contains('lib-item'))
      .map((li) => words(li).split('Remove')[0].trim());
    const summary = words(document.getElementById('libSearchMsg'));
    const m = /^Showing (\d+) of (\d+)/.exec(summary);
    const label = (id) => { const b = document.getElementById(id); return b ? words(b) : null; };
    return { rows, summary, shown: m ? Number(m[1]) : null, qMsg: words(document.getElementById('qFilterMsg297')),
             az: label('sortAzQueueBtn'), len: label('sortLenQueueBtn'), rate: label('sortRateQueueBtn'), surprise: label('qSurpriseBtn') };
  });
  const check = (state, what) => {
    assert.equal(state.rows.length, 1, what + ' must leave the one row the two boxes leave - the card drew ' + state.rows.length + ': ' + JSON.stringify(state.rows));
    assert.equal(state.shown, state.rows.length,
      what + ' must leave the sentence on the rows on screen: the sentence says ' + state.shown + ' shown, the card draws ' +
      state.rows.length + ', and the queue says "' + state.qMsg + '"');
  };
  try {
    await boot('w27repaint1' + Date.now());
    await p.fill('#qFilter297', 'alpha');
    await p.waitForTimeout(1100);
    await p.fill('#libSearch', 'one');
    await p.waitForTimeout(1300);
    const start = await read();
    assert.equal(start.rows.length, 1, 'the two boxes must leave one row before anything is pressed - the card drew ' + start.rows.length);
    assert.match(start.summary, /^Showing 1 of 5/, 'the sentence must start on the row the boxes leave - it read "' + start.summary + '"');

    await p.click('#sortAzQueueBtn');
    await p.waitForTimeout(1300);
    const az = await read();
    assert.match(String(az.az), /^Sort: A to Z/, 'the A to Z chip must still sort and say so - it read "' + az.az + '"');
    check(az, 'Sort A to Z');

    await p.click('#sortLenQueueBtn');
    await p.waitForTimeout(1300);
    const len = await read();
    assert.match(String(len.len), /^Sort: shortest first/, 'the length sort chip must still sort and say so - it read "' + len.len + '"');
    check(len, 'Sort by length');

    await p.click('#sortRateQueueBtn');
    await p.waitForTimeout(1300);
    check(await read(), 'Sort by rating');

    await p.click('#qSurpriseBtn');
    await p.waitForTimeout(1300);
    check(await read(), 'Surprise me');

    await p.fill('#libSearch', '');
    await p.waitForTimeout(1200);
    await p.fill('#qFilter297', '');
    await p.waitForTimeout(1200);
    const all = await read();
    assert.equal(all.rows.length, 5, 'with both boxes empty the card must draw all five - it drew ' + all.rows.length);
    console.log('ok: four queue chips kept the sentence on the one row the boxes leave, and clearing both shows five');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });

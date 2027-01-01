// GUARD-BUDGET: 35 s - measured 10 to 15 s on this box in the lane's own runs at 2026-12-26 01:20, with a second
// browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14447 (lane w27): a video counts as finished five seconds before its end, and the Continue card is where that line shows.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): a row at 297 s of a 300 s video is out of the card, and a row
// at 120 s of 600 s is in it. The five seconds are the app's own rule (a video that ends is finished even if the last
// tick never fired), so a round that moves the line either way changes what a person is offered to continue.
//
// The guard seeds both rows side by side and reads which ones the card drew.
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Date.now();
  const hist = [
    { id: 'a0000000001', title: 'Halfway clip', dur: 600, ts: now - 1000, t: 120 },   // in
    { id: 'a0000000002', title: 'Nearly done clip', dur: 300, ts: now - 2000, t: 297 }, // 3 s left: past the line
  ];
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((hist) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist })); }, hist);
    await p.goto(origin + '/?cb=w27contfive' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
    const card = await p.evaluate(() => {
      const ul = document.getElementById('continueList');
      const rows = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length && !li.querySelector('.lib-empty'))
        .map((li) => (li.textContent || '').replace(/\s+/g, ' ').trim()) : [];
      const line = document.getElementById('contTime');
      return { rows, line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    const text = card.rows.join(' | ');
    assert.match(text, /Halfway clip/, 'the video 480 s from its end is offered to continue: ' + text);
    assert.doesNotMatch(text, /Nearly done clip/, 'the video 3 s from its end is not - five seconds is the line: ' + text);
    assert.equal(card.rows.length, 1, 'and the card draws exactly one row: ' + JSON.stringify(card.rows));
    console.log('PASS a video three seconds from its end is finished for the Continue card, one at 120 of 600 is not\n  '
      + text + '\n  ' + card.line);
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });

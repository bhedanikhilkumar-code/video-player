// GUARD-BUDGET: 35 s - measured 10 to 15 s on this box in the lane's own runs at 2026-12-26 01:20, with a second
// browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14447 (lane w27): pressing a Continue row resumes ten seconds early - and the screen says so while it does it.
//
// Measured on the tip (2026-12-26, app-1.cf48fbebe5.js): a row saved at 120 s of 600 draws "2:00 / 10:00 · 8 min left";
// pressing it opens the player with start=110 and raises "Started 10 seconds early to jog your memory".
//
// The jog is the app's own choice, and it is only honest while both halves are there: a start ten seconds early with no
// word is a lie about the saved position, and the word with no jog is a promise the player does not keep. The guard
// reads the player's own URL and the toast together, in one run.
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
  const hist = [{ id: 'a0000000001', title: 'Halfway clip', dur: 600, ts: now - 1000, t: 120 }];
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((hist) => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist })); }, hist);
    await p.goto(origin + '/?cb=w27contjog' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
    const rowText = await p.evaluate(() => {
      const ul = document.getElementById('continueList');
      const row = ul ? Array.from(ul.querySelectorAll('li')).find((li) => li.getClientRects().length && !li.querySelector('.lib-empty')) : null;
      return row ? (row.textContent || '').replace(/\s+/g, ' ').trim() : '(no row)';
    });
    assert.match(rowText, /2:00 \/ 10:00 · 8 min left/, 'the row says the saved position is 2:00: ' + rowText);
    await p.evaluate(() => {
      const ul = document.getElementById('continueList');
      const row = ul ? Array.from(ul.querySelectorAll('li')).find((li) => li.getClientRects().length && !li.querySelector('.lib-empty')) : null;
      const btn = row ? (row.querySelector('.lib-open') || row.querySelector('button')) : null;
      if (btn) btn.click();
    });
    await p.waitForTimeout(2000);
    const after = await p.evaluate(() => {
      const f = document.querySelector('#player iframe, iframe[src*="youtube"]');
      const toast = document.getElementById('vpToast');
      return { src: f ? f.getAttribute('src') : '', toast: toast ? (toast.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    });
    assert.match(after.src, /[?&]start=110\b/, 'the player is asked for 110 s, ten before the saved 120: ' + after.src);
    assert.match(after.toast, /Started 10 seconds early to jog your memory/, 'and the screen says why: ' + after.toast);
    console.log('PASS pressing a row saved at 2:00 opens it at 1:50 and says it started ten seconds early\n  '
      + rowText + '\n  start=110 · ' + after.toast);
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });

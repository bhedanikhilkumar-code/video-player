// GUARD-BUDGET: 40 s - measured 18 to 24 s on this box in the lane's own runs at 2026-12-26 01:5x, with a second
// browser running beside it; the number is the measurement plus a margin, not the measurement.
// Round 14492 (lane w27): the Recommended shelf says how many files it shows.
//
// Measured on the tip (2026-12-26, app-1.fcf169fe1b.js): the shelf keeps up to 40 files in vp-lphist.v1 and draws eight
// rows. Seeded with twenty files it listed eight of them - h19 down to h12 - and the card carried no line and no control
// saying the other twelve existed, so twelve files a person had opened were on the device and out of reach.
//
// The guard reads the rows the card draws and the card's own words: with twenty files it must say how many of how many
// it is showing and offer the rest behind one chip, the chip must open them, and a shelf with three files must say
// nothing extra. A shelf that draws eight and stays quiet fails here.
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
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1400 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const now = Math.floor(Date.now() / 1000);
  const seed = (count) => {
    const m = {};
    for (let i = 0; i < count; i++) {
      const name = 'file' + String(i).padStart(2, '0') + '.mp4';
      m['file:' + name + '|' + (9000 + i) + '|1700000' + String(500000 + i)] = { p: 1, t: now - (1000 - i * 10), d: 60, n: name };
    }
    return m;
  };
  const boot = async (cb, hist) => {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.evaluate((hist) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      if (hist) localStorage.setItem('vp-lphist.v1', JSON.stringify(hist));
    }, hist);
    await p.goto(origin + '/?cb=' + cb, { waitUntil: 'domcontentloaded', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
    await p.waitForTimeout(1400);
  };
  const read = () => p.evaluate(() => {
    const ul = document.getElementById('lpRecsList505');
    const rows = ul ? Array.from(ul.querySelectorAll('li')).filter((li) => li.getClientRects().length)
      .map((li) => ((li.querySelector('.pl-name') || {}).textContent || '').trim()) : [];
    const line = document.getElementById('lpRecsCount505');
    const chip = document.getElementById('lpRecsMore505');
    const words = (el) => (el && !el.hidden && el.getClientRects().length) ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return { rows, line: words(line), chip: words(chip) };
  });
  try {
    await boot('w27shelfcnt' + Date.now(), seed(20));
    const first = await read();
    assert.equal(first.rows.length, 8, 'twenty files opened, the short shelf draws eight rows - got ' + first.rows.length + ' (' + first.rows.join(', ') + ')');
    assert.equal(first.line, 'Showing 8 of 20 files',
      'with twenty files the card must say how many of how many it is showing - the card said "' + first.line + '"');
    assert.equal(first.chip, 'Show all (12 more)',
      'the card must offer the other twelve behind one control - it offered "' + first.chip + '"');

    await p.evaluate(() => { const c = document.getElementById('lpRecsMore505'); if (c) c.click(); });
    await p.waitForTimeout(600);
    const open = await read();
    assert.equal(open.rows.length, 20, 'pressing the chip must draw every file the shelf holds - it drew ' + open.rows.length);
    assert.equal(open.line, 'Showing all 20 files', 'with the rest open the card must say it shows all of them - it said "' + open.line + '"');
    assert.equal(open.chip, 'Show less', 'the open card must offer a way back - it offered "' + open.chip + '"');

    await p.evaluate(() => { const c = document.getElementById('lpRecsMore505'); if (c) c.click(); });
    await p.waitForTimeout(600);
    const back = await read();
    assert.equal(back.rows.length, 8, 'the way back must fold the shelf to eight rows - it left ' + back.rows.length);
    assert.equal(back.line, 'Showing 8 of 20 files', 'folded back, the card must say 8 of 20 again - it said "' + back.line + '"');

    await boot('w27shelfcnt3' + Date.now(), seed(3));
    const small = await read();
    assert.equal(small.rows.length, 3, 'three files must draw three rows - it drew ' + small.rows.length);
    assert.equal(small.line, '', 'three files fit the short shelf, so the card must say nothing about a count - it said "' + small.line + '"');
    assert.equal(small.chip, '', 'three files fit the short shelf, so the card must offer no control - it offered "' + small.chip + '"');
    console.log('ok: the shelf says 8 of 20, opens the other 12, folds back, and stays quiet at 3');
  } finally {
    await br.close();
    srv.close();
  }
})().catch((e) => { console.error('GUARD-FAIL ' + (e && e.message || e)); process.exit(1); });

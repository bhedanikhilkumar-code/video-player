// Round 12881 (worker 5, the precedence sweep, site 3 of 4): the favourites "let go" list labelled each row's checkbox with
// the stored title, so a screen reader read a name the page does not show. Same expression, a different field: an accessible
// name rather than visible text.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CUSTOM = 'Holiday clip';
const STORED = 'Old Title';
const ID = 'ccccccccccc';

async function withPage(seed, fn) {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([custom, stored, id, seedJson]) => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, customNames480: { [id]: custom } }));
      localStorage.setItem('vp-library.v1', JSON.stringify(Object.assign({ queue: [], favs: [], later: [], hist: [] }, JSON.parse(seedJson))));
    }, [CUSTOM, STORED, ID, JSON.stringify(seed)]);
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(900);
    return await fn(p);
  } finally { await br.close(); srv.close(); }
}

(async () => {
  try {
  const r = await withPage({ favs: [{ id: ID, title: STORED, dur: 600 }] }, async (p) => {
    await p.evaluate(() => {
      const card = document.getElementById('favLetGoCard');
      if (!card) return;
      card.open = true;
      card.dispatchEvent(new Event('toggle'));
    });
    await p.waitForTimeout(700);
    return await p.evaluate(() => {
      const card = document.getElementById('favLetGoCard');
      if (!card) return { card: false };
      return { card: true,
        labels: [...card.querySelectorAll('input[type=checkbox]')].map((e) => e.getAttribute('aria-label')).filter(Boolean),
        rows: [...card.querySelectorAll('.lg-t')].map((e) => e.textContent.trim()) };
    });
  });
  assert.equal(r.card, true, 'the favourites let-go card is on the page');
  assert.ok(r.labels.length > 0, 'the card lists the video with a checkbox (' + JSON.stringify(r.labels) + ')');
  for (const label of r.labels) {
    assert.ok(label.includes(CUSTOM), 'the checkbox is named the way the page names the video (got ' + JSON.stringify(label) + ')');
    assert.ok(!label.includes(STORED), 'and not by the stored title the app no longer shows (' + label + ')');
  }
  assert.ok(r.rows.length > 0, 'the card also shows the video as a row (' + JSON.stringify(r.rows) + ')');
  for (const row of r.rows) {
    assert.ok(row.includes(CUSTOM), 'and the row itself names it the way the page does - a label and a row that disagree is the same bug (got ' + JSON.stringify(row) + ')');
  }
  console.log('  site 3: ' + JSON.stringify(r.labels) + ' · rows ' + JSON.stringify(r.rows));
  } catch (e) { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); }
})();

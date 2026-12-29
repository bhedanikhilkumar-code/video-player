// Round 12881 (worker 5, the precedence sweep, site 4 of 4): the history-by-date card listed each video under its stored
// title. Same expression, a different card and a different field: a time line rather than a plain row.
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
  const r = await withPage({ hist: [{ id: ID, title: STORED, ts: Date.now() - 3600000, t: 30, dur: 600, done: false }] }, async (p) => {
    await p.evaluate(() => {
      const card = document.getElementById('histDateCard');
      if (!card) return;
      card.open = true;
      card.dispatchEvent(new Event('toggle'));
      const d = new Date();
      const iso = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const inp = document.getElementById('hdIn');
      if (inp) { inp.value = iso; inp.dispatchEvent(new Event('input', { bubbles: true })); }
      const go = document.getElementById('hdGo');
      if (go) go.click();
    });
    await p.waitForTimeout(900);
    return await p.evaluate(() => {
      const card = document.getElementById('histDateCard');
      if (!card) return { card: false };
      const msg = document.getElementById('hdMsg');
      return { card: true, rows: [...card.querySelectorAll('.hd-t')].map((e) => e.textContent.trim()), msg: msg ? msg.textContent : null };
    });
  });
  assert.equal(r.card, true, 'the history-by-date card is on the page');
  assert.ok(r.rows.length > 0, 'the card lists the video (' + JSON.stringify(r.rows) + ')');
  for (const row of r.rows) {
    assert.ok(row.includes(CUSTOM), 'the row names the video the way the app does (got ' + JSON.stringify(row) + ')');
    assert.ok(!row.includes(STORED), 'and not by the stored title the app no longer shows (' + row + ')');
  }
  console.log('  site 4: ' + JSON.stringify(r.rows));
  } catch (e) { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); }
})();

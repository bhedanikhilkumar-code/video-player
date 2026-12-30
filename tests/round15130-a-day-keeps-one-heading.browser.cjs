// Round 15130 (w2): a day's rows stay under one day heading, whatever order the store holds them in.
//
// Measured on the base: history with two days, each day one finished row and one in-progress row. The store keeps the
// finished rows first, so the list painted Today / Today done / Yesterday / Yest done / Today / Today open / Yesterday /
// Yest open - four day headings for two days, and the two rows of a day under different headings. The same four headings
// came back after "Clear this day" and its Undo.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const shape = () => {
  const d = new Date();
  const t10 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10, 0, 0).getTime();
  const y10 = t10 - 864e5;
  // the store keeps finished rows first - that is the order the undo puts back
  return { queue: [], later: [], favs: [], hist: [
    { id: 'D8AAAAAAAA1', title: 'Today done', ts: t10, t: 600, dur: 600, done: true },
    { id: 'D8CCCCCCCC3', title: 'Yest done', ts: y10, t: 600, dur: 600, done: true },
    { id: 'D8BBBBBBBB2', title: 'Today open', ts: t10 + 1200e3, t: 200, dur: 600, done: false },
    { id: 'D8DDDDDDDD4', title: 'Yest open', ts: y10 + 1200e3, t: 200, dur: 600, done: false },
  ] };
};

const view = (p) => p.evaluate(() => {
  const list = Array.from(document.querySelectorAll('#histList > li'));
  const heads = list.filter(li => /hist-day/.test(li.className || '')).map(li => { const sp = li.querySelector('span'); return (sp ? sp.textContent : li.textContent || '').replace(/\s+/g, ' ').trim(); });
  const rows = list.filter(li => /Today (done|open)|Yest (done|open)/.test(li.textContent || '')).map(li => { const m = /^(Today done|Today open|Yest done|Yest open)/.exec((li.textContent || '').replace(/\s+/g, ' ').trim()); return m ? m[1] : '?'; });
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  return { heads, rows, items: list.length, store: (lib.hist || []).map(x => x.title).join('|') };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript((s) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(s));
  } catch (e) {} }, shape());
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { const b = document.getElementById('lhHist'); if (b) b.click(); });
  await p.waitForTimeout(1100);

  const loaded = await view(p);
  assert.equal(loaded.heads.length, 2, 'a plain load shows one heading per day: ' + JSON.stringify(loaded));
  assert.deepEqual(loaded.heads, ['Today', 'Yesterday'], 'Today then Yesterday: ' + JSON.stringify(loaded.heads));
  assert.deepEqual(loaded.rows, ['Today done', 'Today open', 'Yest done', 'Yest open'], "each day's rows sit under its own heading: " + JSON.stringify(loaded.rows));

  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('#histList button.hist-day-x')).find(x => /Today/.test(x.getAttribute('aria-label') || '')); if (b) b.click(); });
  await p.waitForTimeout(1200);
  const cleared = await view(p);
  assert.equal(cleared.heads.length, 1, 'after the clear one day is left: ' + JSON.stringify(cleared));

  await p.evaluate(() => { const b = document.querySelector('.vp-undo'); if (!b) return; b.click(); });
  await p.waitForTimeout(1400);
  const back = await view(p);
  assert.equal(back.heads.length, 2, 'and the undo brings back one heading per day, not one per row: ' + JSON.stringify(back));
  assert.deepEqual(back.rows, ['Today done', 'Today open', 'Yest done', 'Yest open'], "the rows come back under their own day: " + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15130: a day keeps one heading - ' + JSON.stringify({ loaded: loaded.heads, rows: loaded.rows, back: back.heads }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

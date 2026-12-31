// Round 14958 (w2): the finished line steps aside when a filter narrows the history under it.
//
// Measured on the base: four history rows, two of them finished, "2 / 4 finished" beside them. Pressing "Only unwatched"
// left three rows on screen and the line went on reading "2 / 4 finished" - round 8951 only taught it about the search
// box, and round 14912 gave the queue's lines the visible-row rule this line was still missing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC', D = 'DDDDDDDDDDD';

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

const read = (p) => p.evaluate(() => {
  const line = document.getElementById('histFinLine');
  const list = document.getElementById('histList');
  const rows = list ? Array.from(list.children).filter((x) => x.tagName === 'LI' && !(x.classList && (x.classList.contains('hist-day') || x.classList.contains('fav-fold-row')))) : [];
  return {
    line: line ? { text: (line.textContent || '').replace(/\s+/g, ' ').trim(), hidden: line.hidden === true } : null,
    rows: rows.length,
    visible: rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length,
  };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1400 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    const now = Date.now();
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'AAAAAAAAAAA', title: 'Done one', ts: now - 1000, t: 600, dur: 600, done: true },
        { id: 'BBBBBBBBBBB', title: 'Done two', ts: now - 2000, t: 600, dur: 600, done: true },
        { id: 'CCCCCCCCCCC', title: 'Half one', ts: now - 3000, t: 120, dur: 600, done: false },
        { id: 'DDDDDDDDDDD', title: 'Half two', ts: now - 4000, t: 60, dur: 600, done: false },
      ],
    }));
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const whole = await read(p);
  assert.equal(whole.visible, 4, 'four history rows are on screen: ' + JSON.stringify(whole));
  assert.equal(whole.line.hidden, false, 'and the finished line is there: ' + JSON.stringify(whole));
  assert.match(whole.line.text, /2 \/ 4 finished/, 'counting the whole history: ' + JSON.stringify(whole));

  // Only unwatched leaves the two unfinished rows: a "2 / 4 finished" over them describes rows that are not there
  await p.evaluate(() => { const b = document.getElementById('histUnwBtn'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const list = document.getElementById('histList');
    const line = document.getElementById('histFinLine');
    if (!list || !line) return false;
    const rows = Array.from(list.children).filter((x) => x.tagName === 'LI' && !(x.classList && x.classList.contains('hist-day')));
    const vis = rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length;
    return vis === 2 && line.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const chipped = await read(p);
  assert.equal(chipped.visible, 2, 'Only unwatched leaves two rows: ' + JSON.stringify(chipped));
  assert.equal(chipped.line.hidden, true, 'so the whole-history line steps aside: ' + JSON.stringify(chipped));

  // turning the chip off brings the line back over its own four rows
  await p.evaluate(() => { const b = document.getElementById('histUnwBtn'); if (b) b.click(); });
  await p.waitForFunction(() => {
    const list = document.getElementById('histList');
    const line = document.getElementById('histFinLine');
    if (!list || !line) return false;
    const rows = Array.from(list.children).filter((x) => x.tagName === 'LI' && !(x.classList && x.classList.contains('hist-day')));
    return rows.filter((x) => x.style.display !== 'none' && x.offsetParent !== null).length === 4 && !line.hidden;
  }, null, { timeout: 5000 }).catch(() => {});
  const back = await read(p);
  assert.equal(back.visible, 4, 'the chip off shows all four rows: ' + JSON.stringify(back));
  assert.equal(back.line.hidden, false, 'and the line comes back: ' + JSON.stringify(back));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14958: the finished line follows the row chips - ' + JSON.stringify({ whole, chipped, back }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

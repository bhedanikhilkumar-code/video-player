// Round 14637 (w2): a bin row's first paint says the same day as every other surface for the same moment.
//
// The bin row is painted twice: once when the row is built (round 12916's age) and again by the age registry (round
// 14622's calendar-day words). For a removal at 23:00 yesterday the two disagreed until the next tick - the row said
// "today" while the trim row and the Watch later row said "yesterday" for the same moment. This guard opens the bin with
// the clock at 00:30 and reads the row as it is painted, not after the registry has corrected it.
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  // the clock is 00:30 today; the removal happened at 23:00 yesterday, so it is yesterday by the calendar and 1.5 hours
  // ago by the clock - the two readings that used to disagree
  await ctx.addInitScript(() => { try {
    var fixed = new Date(2026, 11, 26, 0, 30, 0).getTime();
    var RealDate = Date;
    function FixedDate(a, b, c, d, e, f, g) {
      if (!(this instanceof FixedDate)) return new RealDate(fixed).toString();
      if (arguments.length === 0) return new RealDate(fixed);
      if (arguments.length === 1) return new RealDate(a);
      return new RealDate(a, b === undefined ? 0 : b, c === undefined ? 1 : c, d || 0, e || 0, f || 0, g || 0);
    }
    FixedDate.prototype = RealDate.prototype;
    FixedDate.now = function () { return fixed; };
    FixedDate.parse = RealDate.parse; FixedDate.UTC = RealDate.UTC;
    window.Date = FixedDate;
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-bin.v1', JSON.stringify([
      { at: new RealDate(2026, 11, 25, 23, 0, 0).getTime(), list: 'later', item: { id: 'dQw4w9WgXcQ', title: 'A parked video' } }
    ]));
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { var b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(250);
  const row = await p.evaluate(() => {
    const ages = Array.from(document.querySelectorAll('.bin-age')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim());
    const panel = document.getElementById('binPanel');
    const open = panel ? !panel.hidden && panel.offsetParent !== null : false;
    return { ages, open, rows: panel ? panel.querySelectorAll('.bin-row').length : 0 };
  });
  assert.ok(row.open, 'the bin panel opened: ' + JSON.stringify(row));
  assert.equal(row.rows, 1, 'the bin shows the one removal the fixture holds: ' + JSON.stringify(row));
  assert.equal(row.ages.length, 1, 'the row carries its age: ' + JSON.stringify(row));
  assert.equal(row.ages[0], '\u00b7 yesterday',
    'a removal at 23:00 yesterday read ' + JSON.stringify(row.ages[0]) + ' at 00:30, while every other surface for that moment says yesterday');
  await browser.close(); srv.close();
  console.log('round14637: the bin row says yesterday for a removal at 23:00 yesterday -', JSON.stringify(row));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

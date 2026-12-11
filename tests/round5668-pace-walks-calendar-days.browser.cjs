// The "this list clears in about N days" line built its 14-day window by stepping back 24 hours at a
// time. The morning after a clock change that is not a calendar day: on a 23-hour day the step lands
// at 23:30 of the day before yesterday, so a whole day drops out of the window and the average is
// built on the wrong days. The window walks calendar days now, through the same round 7622 helper
// the stats panel uses. The test runs in a zone with a clock change and a clock set to the morning
// after it, so the old arithmetic and the new disagree about which days the average covers.
// Round 5668.
const assert = require('node:assert/strict');
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');

const root = path.resolve(__dirname, '..');
const HTML = process.env.VP_TEST_HTML ? fs.readFileSync(process.env.VP_TEST_HTML) : null;

(async () => {
  const server = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(HTML && f.endsWith('index.html') ? HTML : fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise((res) => server.listen(0, res));
  const origin = 'http://localhost:' + server.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  try {
    const c = await b.newContext({ serviceWorkers: 'block', timezoneId: 'America/New_York' });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    // 2026-03-09T04:30Z is 00:30 on the morning after the March 8 clock change in New York.
    await p.clock.install({ time: new Date('2026-03-09T04:30:00Z') });
    await p.addInitScript(() => {
      const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const days = {};
      for (let i = 0; i < 14; i++) days[day(i)] = 60;
      days[day(1)] = 3600; // yesterday was a long evening
      localStorage.setItem('vp-library.v1', JSON.stringify({
        later: [{ id: 'laterlater1', title: 'Long one', dur: 600 }],
        hist: [{ id: 'laterlater1', title: 'Long one', dur: 600, t: 0, ts: Date.now() - 3600000 }],
        queue: [], favs: [], qcur: null,
      }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ days: days, total: 4380, plays: 5, videos: {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
    });
    await p.goto(origin + '/?cb=5668', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
    await p.waitForTimeout(1200);
    const line = await p.evaluate(() => {
      const el = document.getElementById('laterPace');
      return el ? el.textContent.trim() : null;
    });
    assert.ok(line && line.length, 'the pace line is on screen (' + line + ')');
    // 14 calendar days: today 60 + yesterday 3600 + twelve days at 60 = 4380 over 14 days = ~5 min a day,
    // and a 600-second backlog at that pace clears in 2 days. The 24-hour grid dropped yesterday, which
    // left 60 seconds a day and a 10-day estimate.
    assert.match(line, /~5 min a day/, 'the average is built on the 14 calendar days (' + line + ')');
    assert.match(line, /about 2 days/, 'and the estimate follows it (' + line + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the pace window walks calendar days across a clock change');
  } finally {
    await b.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });

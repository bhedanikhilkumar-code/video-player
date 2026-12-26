// The "around <weekday date>" target on the Watch later pace line was the clock plus days * 86400000,
// a fixed 24-hour grid. On the 23-hour day a clock change makes, that slides past midnight and names
// the day after the one the estimate meant. The target steps whole calendar days now. The test runs in
// a zone with a clock change, on the evening before it, with an estimate of one day.
// Round 5671.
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
    // 2026-03-08T04:30Z is 23:30 on March 7 in New York, the evening before the clocks go forward.
    // Adding 24 real hours to it lands at 00:30 on March 9, because March 8 is only 23 hours long.
    await p.clock.install({ time: new Date('2026-03-08T04:30:00Z') });
    await p.addInitScript(() => {
      const day = (n) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
      const days = {};
      days[day(0)] = 600;
      days[day(1)] = 600;
      localStorage.setItem('vp-library.v1', JSON.stringify({
        later: [{ id: 'laterlater1', title: 'Long one', dur: 600 }],
        hist: [{ id: 'laterlater1', title: 'Long one', dur: 600, t: 0, ts: Date.now() - 3600000 }],
        queue: [], favs: [], qcur: null,
      }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ days: days, total: 1200, plays: 2, videos: {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
    });
    await p.goto(origin + '/?cb=5671', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
    await p.waitForTimeout(1200);
    const line = await p.evaluate(() => {
      const el = document.getElementById('laterPace');
      return el ? el.textContent.trim() : null;
    });
    assert.ok(line && line.length, 'the pace line is on screen (' + line + ')');
    // 600 seconds a day over two active days, a 600-second backlog: one day from March 7 is March 8,
    // a Sunday. The 24-hour grid named March 9 instead.
    assert.match(line, /about 1 day/, 'the estimate is one day (' + line + ')');
    assert.match(line, /Sun, Mar 8/, 'and the date it names is one calendar day ahead (' + line + ')');
    assert.ok(!/Mar 9/.test(line), 'not the day the 24-hour grid lands on (' + line + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the pace line names the right calendar day across a clock change');
  } finally {
    await b.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });

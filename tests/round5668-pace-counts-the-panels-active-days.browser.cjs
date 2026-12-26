// The Watch stats panel counts a day as active when any whole second was watched, and this line's
// average used its own 30-second rule, so the two disagreed about which days the numbers are made
// of: a day with five seconds of watching was an active day in the panel and invisible to the pace.
// The line uses the panel's rule now - any whole second - so both are built from the same days.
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
    const c = await b.newContext({ serviceWorkers: 'block' });
    const p = await c.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    await p.addInitScript(() => {
      const d = new Date(); d.setHours(12, 0, 0, 0);
      const key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      const days = {}; days[key] = 5; // five seconds today, and nothing else
      localStorage.setItem('vp-library.v1', JSON.stringify({
        later: [{ id: 'laterlater1', title: 'Long one', dur: 600 }],
        hist: [{ id: 'laterlater1', title: 'Long one', dur: 600, t: 0, ts: Date.now() - 3600000 }],
        queue: [], favs: [], qcur: null,
      }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ days: days, total: 5, plays: 1, videos: {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
    });
    await p.goto(origin + '/?cb=5668b', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
    await p.waitForTimeout(1200);
    const line = await p.evaluate(() => { const el = document.getElementById('laterPace'); return el ? el.textContent.trim() : null; });
    assert.ok(line && line.length, 'the pace line is on screen (' + line + ')');
    assert.match(line, /~5 sec a day/, 'five seconds today is an active day, as the stats panel counts it (' + line + ')');
    assert.doesNotMatch(line, /Watch a little and this line will estimate/, 'so the line estimates instead of asking for more watching (' + line + ')');
    assert.deepEqual(errors, []);
    console.log('PASS the pace counts the same active days as the stats panel');
  } finally {
    await b.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });

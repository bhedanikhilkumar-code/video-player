// "Yesterday" in the Recently watched day groups was the clock minus 86400000. On the morning after a
// clock change that is the day before yesterday: the 23-hour day made the video watched yesterday show
// its date, and the video watched the day before was grouped under "Yesterday". The step is one
// calendar day back from local midnight now.
// Round 5672.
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
    // 2026-03-09T04:30Z is 00:30 on March 9 in New York, the morning after the 23-hour March 8.
    await p.clock.install({ time: new Date('2026-03-09T04:30:00Z') });
    await p.addInitScript(() => {
      const at = (monthDay, hour) => {
        const d = new Date(); d.setHours(hour, 0, 0, 0);
        const parts = monthDay.split('-').map(Number);
        d.setFullYear(2026, parts[0] - 1, parts[1]);
        return d.getTime();
      };
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [
          { id: 'yester00001', title: 'Watched yesterday', dur: 600, t: 300, ts: at('3-8', 12) },
          { id: 'before00001', title: 'Watched the day before', dur: 600, t: 300, ts: at('3-7', 12) },
        ],
        queue: [], favs: [], later: [], qcur: null,
      }));
      localStorage.setItem('vp-stats.v1', JSON.stringify({ days: {}, total: 0, plays: 2, videos: {} }));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, histDay478: true }));
      localStorage.setItem('vp-tour.v1', '1');
    });
    await p.goto(origin + '/?cb=5672', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    // The installed clock is paused, so the app's deferred paints only run when the clock is moved.
    await p.clock.runFor(4000);
    await p.evaluate(() => { const s = document.getElementById('library'); if (s && s.classList.contains('sec-collapsed')) { const t = s.querySelector('.sec-toggle'); if (t) t.click(); } });
    await p.clock.runFor(3000);
    const groups = await p.evaluate(() => {
      const box = document.getElementById('histDay478');
      if (!box) return null;
      const out = [];
      box.querySelectorAll('.later-group-h281').forEach((h) => {
        const ul = h.nextElementSibling;
        out.push({ label: h.textContent.trim(), rows: ul ? [...ul.querySelectorAll('li')].map((li) => li.textContent.trim()) : [] });
      });
      return out;
    });
    assert.ok(groups && groups.length, 'the day groups are on screen (' + JSON.stringify(groups) + ')');
    const yest = groups.find((g) => /^Yesterday/.test(g.label));
    const before = groups.find((g) => g.rows.some((r) => r.includes('Watched the day before')));
    assert.ok(yest, 'one group is called Yesterday (' + JSON.stringify(groups.map((g) => g.label)) + ')');
    assert.ok(yest.rows.some((r) => r.includes('Watched yesterday')), 'and it holds the video watched yesterday (' + JSON.stringify(yest.rows) + ')');
    assert.ok(!yest.rows.some((r) => r.includes('Watched the day before')), 'not the one watched the day before (' + JSON.stringify(yest.rows) + ')');
    assert.ok(before && !/^Yesterday/.test(before.label), 'the day before is grouped under its own label (' + (before && before.label) + ')');
    assert.match(before.label, /Saturday/, 'which is the weekday it was (' + (before && before.label) + ')');
    assert.deepEqual(errors, []);
    console.log('PASS yesterday means yesterday across a clock change');
  } finally {
    await b.close();
    await new Promise((r) => server.close(r));
  }
})().catch((e) => { console.error(e && e.message ? e.message : e); process.exit(1); });

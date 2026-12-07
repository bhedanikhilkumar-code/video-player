// Round 3264: the monthly data budget's "says once a day" dedupe keyed its day with
// new Date().toISOString().slice(0,10) - a UTC day - while the app's day keys
// (stats, streaks, wind-down, alarm) are all local. Between local midnight and UTC
// midnight (00:00-05:29 in IST) a user already told that local day was told AGAIN,
// and prefs recorded the UTC day as if it were today. Key the dedupe by the local day.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
const s = http.createServer((q, r) => {
  try { let f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.setHeader('Content-Type', 'text/html'); r.end(fs.readFileSync(f)); } catch { r.writeHead(404); r.end(); }
});
(async () => {
  await new Promise(r => s.listen(8447, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const errors = [];
  try {
    const c = await browser.newContext({ serviceWorkers: 'block', timezoneId: 'Asia/Kolkata' });
    const p = await c.newPage(); p.on('pageerror', e => errors.push(e.message)); p.setDefaultTimeout(10000);
    await c.route('**/*', r => r.request().url().startsWith('http://localhost:8447') ? r.continue() : r.abort());
    await c.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      // Freeze the clock at 04:00 IST on 2026-12-05: locally the 5th, still the 4th in UTC.
      var RD = window.Date;
      var FIXED = new RD(2026, 11, 5, 4, 0, 0).getTime();
      function FD() {
        if (arguments.length) return new (Function.prototype.bind.apply(RD, [null].concat([].slice.call(arguments))))();
        return new RD(FIXED);
      }
      FD.now = function () { return FIXED; };
      FD.UTC = RD.UTC; FD.parse = RD.parse; FD.prototype = RD.prototype;
      window.Date = FD;
      try {
        localStorage.setItem('vp-tour.v1', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, dataSaver: false, dataBudget320: 2, dataBudgetDay320: '2026-12-05' }));
        localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 20000, plays: 1, videos: {}, days: { '2026-12-04': 20000 }, hours: {} }));
      } catch (e) {}
    });
    await p.goto('http://localhost:8447/?cb=3264-test');
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(2000); // budPaint320 runs at startup
    const st = await p.evaluate(() => ({
      day: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').dataBudgetDay320),
      toast: (document.getElementById('vpToast') || {}).textContent || ''
    }));
    require('node:assert/strict').equal(st.day, '2026-12-05', 'already told this LOCAL day - a UTC key must not re-tell and overwrite the day');
    require('node:assert/strict').ok(!/budget crossed/i.test(st.toast), 'no second budget toast on the same local day');
    require('node:assert/strict').deepEqual(errors, []);
    console.log('round3264 budget local day OK');
  } finally { await browser.close(); s.close(); }
})();

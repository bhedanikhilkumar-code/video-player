// Round 10749 (w12): the alarm that was asleep at its own minute never rang at all.
//
// The alarm tick allows exactly one minute of grace, added in round 3263 so that a page opened in the last seconds of the
// alarm minute still rings. Its own comment says "an open page never misses its alarm", and that is not true for the case
// people actually meet: a laptop asleep at 6:30, opened at 6:34, finds the tick two minutes past the minute and returns -
// no ring, no word, nothing for the rest of the day. The person set an alarm and the alarm did not happen.
//
// A late alarm should still ring, within a bound, and say it is late: a ring is what the feature promised, and a silent
// 6:30 ring at 6:34 reads as a broken alarm. Measured here at 6:34 - rings, and says how late it is - and at 6:45, where
// the alarm is no longer today's and stays quiet, so the window cannot turn into a ring at any hour.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

const PREFS = { lang: 'en', alarm290: { on: true, hh: 6, mm: 30, last: '', src: '', skip: '', days: [], vol: 0 } };

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  async function run(hh, mm) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([w, p]) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(w[0], w[1], w[2], w[3], w[4], w[5], 0).getTime();
      const Real = Date;
      class Pinned extends Real {
        constructor(...a) { if (a.length === 0) super(fixed); else super(...a); }
        static now() { return fixed; }
      }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
    }, [[2026, 11, 18, hh, mm, 20], PREFS]);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    // count the ring itself, so "it rang" is not inferred from a sound nobody can hear in a test
    await page.evaluate(() => { const real = window.__vpAlarmRing295; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });

    let said = '';
    for (let i = 0; i < 22; i++) {
      await page.waitForTimeout(1000);
      said = await page.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
      if (/late/i.test(said)) break;
    }
    const out = await page.evaluate(() => ({ rung: window.__rung, said: (document.querySelector('#vpToast') || {}).textContent || '' }));
    await ctx.close();
    return out;
  }

  try {
    // 6:34, four minutes after the alarm minute: the laptop was asleep at 6:30
    const late = await run(6, 34);
    assert.equal(late.rung, 1, 'the alarm rings when the page wakes four minutes after its minute - it rang ' + late.rung + ' time(s)');
    assert.match(late.said, /6:30\s?AM alarm - 4 minutes late/, 'and says it is late, rather than ringing as if it were on time: ' + JSON.stringify(late.said));

    // 6:45: past the window, the alarm is no longer today's
    const gone = await run(6, 45);
    assert.equal(gone.rung, 0, 'fifteen minutes late is not a late alarm, it is a missed one, and it does not ring at 6:45');

    console.log('PASS: a late alarm rings and says how late, and an alarm an hour gone does not ring.');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

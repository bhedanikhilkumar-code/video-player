// Round 10750 (w12): an alarm just before midnight belongs to the day it was set for.
// GUARD-BUDGET: 155 s - measured 43.5 s alone at 54bb5427 on a quiet box against the 30 s default it inherited, which it overran by nearly half. Raised to 155 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// Round 10749 let a late alarm ring within ten minutes. The day it rings on is not always the day it was set for: an
// alarm at 23:59 that rings at 00:03 is checked against the NEW day, so a Friday-only alarm set for 23:59 never rings
// (Saturday is not a Friday), and a "skip the next alarm once" set for Friday is not seen at all, so the alarm rings
// after the person asked it not to. Both are the same mistake: the tick asks about today when the question is about the
// alarm's own minute.
//
// Measured on both: pinned at 00:03 on a Saturday, a Friday 23:59 alarm rings, and the same alarm with Friday's skip on
// it stays quiet.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

// Saturday 19 December 2026, 00:03:20 - four minutes after a Friday 23:59 alarm
const WHEN = [2026, 11, 19, 0, 3, 20];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  async function run(alarm) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([w, a]) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(w[0], w[1], w[2], w[3], w[4], w[5], 0).getTime();
      const Real = Date;
      class Pinned extends Real {
        constructor(...x) { if (x.length === 0) super(fixed); else super(...x); }
        static now() { return fixed; }
      }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', alarm290: a }));
    }, [WHEN, alarm]);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page.evaluate(() => { const real = window.__vpAlarmRing295; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });
    let said = '';
    for (let i = 0; i < 20; i++) {
      await page.waitForTimeout(1000);
      said = await page.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
      if (/late/i.test(said)) break;
    }
    const out = await page.evaluate(() => ({ rung: window.__rung, said: (document.querySelector('#vpToast') || {}).textContent || '' }));
    await ctx.close();
    return out;
  }

  try {
    const friday = { on: true, hh: 23, mm: 59, last: '', src: '', skip: '', days: [5], vol: 0 };
    const rang = await run(friday);
    assert.equal(rang.rung, 1, 'a Friday 23:59 alarm still rings at 00:03 on Saturday - it rang ' + rang.rung + ' time(s)');
    assert.match(rang.said, /11:59\s?PM alarm - 4 minutes late/, 'and names the minute it was set for: ' + JSON.stringify(rang.said));

    const skipped = await run(Object.assign({}, friday, { days: [], skip: '2026-12-18' }));
    assert.equal(skipped.rung, 0, 'an alarm skipped for Friday does not ring at 00:03 on Saturday');

    console.log('PASS: a just-before-midnight alarm belongs to the day it was set for, for its days and for its skip.');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

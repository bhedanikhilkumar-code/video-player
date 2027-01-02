// Round 10753 (w12): the alarm that passed while no tab was open said nothing, ever.
//
// Round 10749 let an alarm ring within ten minutes of its minute, so a laptop opened at 6:34 still rings. Past that
// window the alarm is today's no longer, and the tick returns - correctly - but nothing anywhere tells the person that
// their 6:30 alarm did not happen. Open the app at nine and there is no trace of it: the day is not marked, no sentence
// was left, and the alarm they set is simply absent from the day.
//
// Said once, on the first tick after a page loads, and only when the alarm was already on before this page loaded - so
// setting a time for earlier today does not immediately announce that it did not ring.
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

  async function run(hh, mm, prefs) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([w, p]) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(w[0], w[1], w[2], w[3], w[4], w[5], 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
    }, [[2026, 11, 18, hh, mm, 20], prefs]);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page.evaluate(() => { const real = window.__vpAlarmRing295; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });
    let said = '';
    for (let i = 0; i < 24; i++) {
      await page.waitForTimeout(1000);
      said = await page.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
      if (/did not ring/i.test(said)) break;
    }
    const out = await page.evaluate(() => ({ rung: window.__rung, said: (document.querySelector('#vpToast') || {}).textContent || '', last: (JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || {}).last || '' }));
    await ctx.close();
    return out;
  }

  try {
    // nine in the morning, an alarm that was set for half past six
    const late = await run(9, 0, PREFS);
    assert.equal(late.rung, 0, 'an alarm two and a half hours gone does not ring');
    assert.match(late.said, /6:30\s?AM alarm did not ring/, 'the day says the alarm did not happen: ' + JSON.stringify(late.said));
    assert.equal(late.last, '2026-12-18', 'and it is marked as dealt with, so the sentence is not repeated all day');

    console.log('PASS: an alarm that passed while no tab was open says so once.');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

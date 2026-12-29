// Round 10776 (w12, timers lane): a snooze taken on an alarm you then switch off still rings.
// GUARD-BUDGET: 120 s - measured 34 s alone on this box on 2026-12-22, guard green. The wait is the ring the guard is proving, so the budget follows the guard rather than the other way round. Raised to 120 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
//
// "Snooze 10 min" queues a ring ten minutes out in the tab. The daily alarm's own switch is one tap away in the same row,
// and its handler says "Daily alarm off." - but the queued ring never asks again, so an alarm switched off a minute after
// being snoozed rings anyway and starts playing. The switch is the strongest thing a person can say about a timer, and it
// arrives before the timer does.
//
// Measured on the tip: fresh page, alarm 06:30 with one playlist, page clock pinned at 06:30:20. The alarm rings, the chip
// is offered, the tap says "Snoozed for 10 minutes - keep this tab open, the ring needs it.", the switch says "Daily alarm
// off." and prefs.alarm290.on is false - and ten minutes later the ring fires again and the video plays.
// The ten-minute wait is the app's own setTimeout(…, 600000); this guard wraps setTimeout and asserts that value before it
// shortens the wait, so the timer being tested is the real one and the wait is the only thing compressed.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10776-a-snooze-rings-after-the-alarm-is-off.browser.cjs
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const PREFS = { lang: 'en', alarm290: { on: true, hh: 6, mm: 30, last: '', src: 'Morning', skip: '', days: [], vol: 0 } };
const PLS = [{ name: 'Morning', items: [{ id: 'dQw4w9WgXcQ', title: 'Morning song' }] }];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([p, pls]) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(2026, 11, 19, 6, 30, 20, 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
      localStorage.setItem('vp-playlists.v1', JSON.stringify(pls));
    }, [PREFS, PLS]);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page.evaluate(() => {
      const real = window.__vpAlarmRing295; window.__rung = 0;
      window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); };
      window.__longTimers = [];
      const st = window.setTimeout.bind(window);
      window.setTimeout = function (fn, ms) { if (ms === 600000) { window.__longTimers.push(ms); return st(fn, 2500); } return st(fn, ms); };
    });
    const said = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    const chip = () => page.evaluate(() => { const b = document.getElementById('alarmSnoozeBtn311'); return b ? (b.hidden ? 'hidden' : 'shown') : 'missing'; });
    const playing = () => page.evaluate(() => (document.getElementById('playBtn') || {}).textContent || '');
    const alarm = () => page.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || null; } catch (e) { return null; } });
    const heard = async (re, ms) => {
      for (let i = 0; i < ms / 250; i++) { if (re.test(await said())) return true; await page.waitForTimeout(250); }
      return false;
    };

    // the ring is the app's own tick: wait for the ring itself, no fixed delay
    let rung = 0;
    for (let i = 0; i < 40 && !rung; i++) { await page.waitForTimeout(500); rung = await page.evaluate(() => window.__rung); }
    assert.equal(rung, 1, 'the alarm rings at its own minute - it rang ' + rung + ' time(s)');
    assert.equal(await chip(), 'shown', 'and the snooze chip is offered for the ring');

    const timersBefore = await page.evaluate(() => window.__longTimers.length);
    await page.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());
    await page.waitForTimeout(300);
    assert.equal(await heard(/Snoozed for 10 minutes - keep this tab open, the ring needs it\./, 12000), true,
      'the tap says what it promised (' + JSON.stringify(await said()) + ')');
    // the ring's own show window is one of these; the tap queues exactly one more, and every one is the app's 600000 ms
    assert.equal(await page.evaluate(() => window.__longTimers.length), timersBefore + 1,
      'the tap queues one more ten-minute wait');
    assert.equal(await page.evaluate(() => window.__longTimers.every((ms) => ms === 600000)), true,
      'and every ten-minute timer on the page is the app\'s own 600000 ms (' + JSON.stringify(await page.evaluate(() => window.__longTimers)) + ')');

    // the person then decides they do not want the alarm at all: one tap on the row's own switch
    await page.evaluate(() => document.getElementById('alarmBtn290').click());
    await page.waitForTimeout(300);
    const al = await alarm();
    assert.equal(al && al.on, false, 'the switch turns the alarm off (' + JSON.stringify(al) + ')');
    // the toast line is shared and the snooze sentence is still holding it, so the switch's own words are waited for
    assert.equal(await heard(/Daily alarm off\./, 12000), true, 'and says so (' + JSON.stringify(await said()) + ')');

    // ten minutes of the app's own timer later
    await page.waitForTimeout(4000);
    assert.equal(await page.evaluate(() => window.__rung), 1,
      'a snooze whose alarm was switched off does not ring - it rang ' + await page.evaluate(() => window.__rung) + ' time(s)');
    assert.doesNotMatch(await playing(), /Pause/, 'and nothing starts playing (' + JSON.stringify(await playing()) + ')');
    assert.equal(await heard(/The alarm is off - the snoozed ring did not come\./, 8000), true,
      'and the app says why the ring it promised did not come (' + JSON.stringify(await said()) + ')');

    console.log('PASS a snooze taken on an alarm that is then switched off does not ring, and says so');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });

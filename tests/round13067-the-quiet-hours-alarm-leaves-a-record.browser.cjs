// GUARD-BUDGET: 210 s - measured 38 s alone on an idle box at 8e1ecc50, twice, exit 0 both times, against the 30 s default it Raised to 210 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// inherited by declaring nothing. A landing's sample killed it at that default every time a round touched index.html or
// package.json, which is most rounds, and the 30 s was never this guard's number - it is land.py's guard_budget default for a
// guard that declares none. One hundred is the alone time with the margin the sample's contention has cost other guards
// (round 8501 went 16.5 s alone to 60 s declared, round 11221 32.5 s to 65 s), not a guess at what the assertions cost: the
// work is two page boots and a 12 s toast wait, and the boots are what grow when six guards share one CPU.
// Round 13067 (w12, timers lane): an alarm that quiet hours silenced leaves no record anyone can find.
//
// Round 10745 gave the quiet-hours alarm a sentence - "Quiet hours are on - the 6:30 AM alarm did not ring." - but it is a
// toast, said once, at the alarm's own minute. Quiet hours are the hours a person is asleep: the one moment the sentence is
// said is the moment nobody is looking, and by the time they open the app the only trace is gone. The alarm's own card says
// the same static hint it always says, so a person who set an alarm and heard nothing has no way to tell "quiet hours took
// it" from "the alarm is broken".
//
// Measured on the tip: alarm 06:30, quiet hours 06:00-07:00, page clock pinned at 06:30:20 - the ring does not happen (0
// rings), the toast says quiet hours, and #alarmLab290 still carries only "Plays your video every day at the same time...".
// After the change the card carries "Quiet hours kept the 6:30 AM alarm silent today." and it is still there after a reload.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13067-a-silenced-alarm-leaves-a-record.browser.cjs
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const PREFS = { lang: 'en', quiet293: { on: true, from: 6, to: 7 },
  alarm290: { on: true, hh: 6, mm: 30, last: '', src: '', skip: '', days: [], vol: 0 } };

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
    await ctx.addInitScript((p) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(2026, 11, 19, 6, 30, 20, 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      if (!sessionStorage.getItem('vp-probe-seeded')) {
        sessionStorage.setItem('vp-probe-seeded', '1');
        localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
      }
    }, PREFS);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page.evaluate(() => { const real = window.__vpAlarmRing295; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });

    const card = () => page.evaluate(() => {
      const l = document.getElementById('alarmLab290');
      return { label: l ? (l.textContent || '').replace(/\s+/g, ' ').trim() : '', rung: window.__rung };
    });
    const said = () => page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');

    // the app's own tick decides the alarm's minute; wait for the tick to spend the day rather than for a fixed delay
    let spent = false;
    for (let i = 0; i < 40 && !spent; i++) {
      await page.waitForTimeout(500);
      spent = await page.evaluate(() => {
        try { const a = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290 || {}; return a.last === '2026-12-19'; } catch (e) { return false; }
      });
    }
    assert.equal(spent, true, 'quiet hours spend the day at the alarm minute (prefs.alarm290.last is today)');
    const first = await card();
    assert.equal(first.rung, 0, 'and the alarm does not ring - it rang ' + first.rung + ' time(s)');
    // the toast line is shared and the low-end hint can be holding it, so the sentence is waited for
    const heard = async (re, ms) => {
      for (let i = 0; i < ms / 250; i++) {
        if (re.test(await said())) return true;
        await page.waitForTimeout(250);
      }
      return false;
    };
    assert.equal(await heard(/Quiet hours are on/, 12000), true, 'the toast still says why at the minute (' + JSON.stringify(await said()) + ')');

    // the record: the card itself has to carry it, because the toast is said to a sleeping room
    assert.match(first.label, /Quiet hours kept the 6:30\s?AM alarm silent today\./,
      'the alarm card says quiet hours kept this morning\'s alarm silent (' + JSON.stringify(first.label) + ')');

    // and it is a record, not a moment: it is still there when the app is opened again
    await page.reload({ waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page.waitForTimeout(800);
    const again = await card();
    assert.match(again.label, /Quiet hours kept the 6:30\s?AM alarm silent today\./,
      'and it is still on the card after a reload (' + JSON.stringify(again.label) + ')');

    // and the record is spent by the next ring: a note that outlived a ring would tell someone their alarm was silenced
    // on a morning it actually rang. Same page shape, quiet hours off, yesterday's record already in the store.
    const ctx2 = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx2.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx2.addInitScript((p) => {
      if (location.hostname !== '127.0.0.1') return;
      const fixed = new Date(2026, 11, 19, 6, 30, 20, 0).getTime();
      const Real = Date;
      class Pinned extends Real { constructor(...a) { if (a.length === 0) super(fixed); else super(...a); } static now() { return fixed; } }
      window.Date = Pinned;
      window.__rung = 0;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
    }, { lang: 'en', quiet293: { on: false, from: 22, to: 6 },
         alarm290: { on: true, hh: 6, mm: 30, last: '', src: 'Morning', skip: '', days: [], vol: 0, note: 'quiet 2026-12-19' } });
    const page2 = await ctx2.newPage(); page2.setDefaultTimeout(30000);
    await page2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await page2.evaluate(() => { const real = window.__vpAlarmRing295; window.__rung = 0; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });
    let rang2 = 0;
    for (let i = 0; i < 40 && !rang2; i++) { await page2.waitForTimeout(500); rang2 = await page2.evaluate(() => window.__rung); }
    assert.equal(rang2, 1, 'with quiet hours off the alarm rings - it rang ' + rang2 + ' time(s)');
    await page2.waitForTimeout(500);
    const afterRing = await page2.evaluate(() => {
      const l = document.getElementById('alarmLab290');
      let note = null; try { note = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}').alarm290.note; } catch (e) {}
      return { label: l ? (l.textContent || '').replace(/\s+/g, ' ').trim() : '', note: note };
    });
    assert.equal(afterRing.note, '', 'the ring clears the record in the store (' + JSON.stringify(afterRing.note) + ')');
    assert.doesNotMatch(afterRing.label, /Quiet hours kept the/,
      'and the card no longer claims this morning was silenced (' + JSON.stringify(afterRing.label) + ')');
    await ctx2.close();

    console.log('PASS a quiet-hours alarm leaves a record on the alarm card, it survives a reload, and a ring spends it');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });

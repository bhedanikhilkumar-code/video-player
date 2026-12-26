// Round 10775 (w12, timers lane): the snooze chip was offered only to a ring that had something to play.
//
// The chip's own comment says "for ten minutes after a ring, a Snooze chip sits in the alarm row: one tap pauses
// playback and rings again ten minutes later". The ring path reaches that chip on its last line, past the branch that
// starts the music - and when the alarm has nothing to play (no source, nothing loaded, empty queue) that branch says
// "Nothing to play - load a video or fill the queue first." and returns. So the one ring a person cannot answer with
// ten more minutes is the ring where the bell is all they got, which is exactly when a second ring is the whole point.
//
// Measured on the tip: fresh page, alarm 06:30 with no source and an empty queue, page clock pinned at 06:30:20 - the
// alarm rings (rung 1, the day marked) and the chip stays hidden, with no show timer created. The same page with a
// playlist seeded offers the chip, so the chip works; it is unreachable in this state.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round10775-the-ring-with-nothing-to-play-offers-the-snooze.browser.cjs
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
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
    }, PREFS);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    // count the ring itself, so "it rang" is not inferred from a sound nobody can hear in a test
    await page.evaluate(() => { const real = window.__vpAlarmRing295; window.__vpAlarmRing295 = function () { window.__rung++; if (real) return real.apply(this, arguments); }; });

    // the ring is the app's own tick, so the guard waits for the ring itself - no fixed delay, and no sentence
    let rung = 0;
    for (let i = 0; i < 40 && !rung; i++) { await page.waitForTimeout(500); rung = await page.evaluate(() => window.__rung); }
    assert.equal(rung, 1, 'the alarm rings at its own minute with nothing to play - it rang ' + rung + ' time(s)');

    const said = await page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
    assert.match(said, /Nothing to play/, 'and it is the ring with nothing to play (' + JSON.stringify(said) + ')');

    const chip = () => page.evaluate(() => {
      const b = document.getElementById('alarmSnoozeBtn311');
      return b ? { there: true, hidden: b.hidden, text: (b.textContent || '').trim() } : { there: false, hidden: true, text: '' };
    });
    const offered = await chip();
    assert.equal(offered.there, true, 'the alarm row carries a snooze chip');
    assert.equal(offered.hidden, false, 'the ring with nothing to play offers the chip for the next ten minutes (' + JSON.stringify(offered) + ')');
    assert.match(offered.text, /Snooze 10 min/, 'and it says what it does (' + offered.text + ')');

    // and it is this ring's chip: the tap takes it, hides it, and promises the ten minutes
    await page.evaluate(() => document.getElementById('alarmSnoozeBtn311').click());
    await page.waitForTimeout(300);
    assert.equal((await chip()).hidden, true, 'the tap hides the chip until the next ring');
    let snoozed = '';
    for (let i = 0; i < 48; i++) {
      snoozed = await page.evaluate(() => (document.getElementById('vpToast') || {}).textContent || '');
      if (/Snoozed for 10 minutes/.test(snoozed)) break;
      await page.waitForTimeout(250);
    }
    assert.match(snoozed, /Snoozed for 10 minutes - keep this tab open, the ring needs it\./,
      'and the tap says what was promised (' + JSON.stringify(snoozed) + ')');

    console.log('PASS the ring with nothing to play offers the snooze chip, and the tap keeps its promise');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL ' + (e && e.message || e)); process.exit(1); });

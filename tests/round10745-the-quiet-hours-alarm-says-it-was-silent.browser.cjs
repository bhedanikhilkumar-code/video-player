// Round 10745 (w12): the daily alarm that quiet hours swallow, and the word it never says.
//
// Quiet hours keeping the alarm silent is intended and written in the quiet-hours hint. What is not is the silence at
// the moment itself: Play at time, its neighbour in the same setting, says "Quiet hours are on - your Play at time
// passed silently." (round 39391), and the alarm says nothing at all. A person who set a 5:45 alarm and heard nothing
// cannot tell "quiet hours swallowed it" from "the alarm is broken" - and the alarm is the one where being wrong costs
// a morning. This guard holds the sentence, that the day is still marked as rung so it cannot repeat, and that an alarm
// the user actually skipped stays a skip and says nothing.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

// A local 5:45 on a Thursday, twenty seconds into the minute the alarm is set for.
const WHEN = [2026, 11, 18, 5, 45, 20];

const PREFS = (extra) => Object.assign({
  lang: 'en',
  alarm290: { on: true, hh: 5, mm: 45, last: '', src: '', skip: '', days: [], vol: 0 },
  quiet293: { on: true, from: 22, to: 6 }
}, extra || {});

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  async function run(prefs) {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(([w, p]) => {
      if (location.hostname !== '127.0.0.1') return;
      // the alarm tick reads new Date(), so the whole page is put at the alarm's own minute
      const fixed = new Date(w[0], w[1], w[2], w[3], w[4], w[5], 0).getTime();
      const Real = Date;
      class Pinned extends Real {
        constructor(...a) { if (a.length === 0) super(fixed); else super(...a); }
        static now() { return fixed; }
      }
      window.Date = Pinned;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify(p));
    }, [WHEN, prefs]);
    const page = await ctx.newPage(); page.setDefaultTimeout(30000);
    await page.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    // the tick is every 15 seconds; give it two of them plus the toast's own dwell
    let said = '';
    for (let i = 0; i < 26; i++) {
      await page.waitForTimeout(1000);
      said = await page.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
      if (/alarm/i.test(said)) break;
    }
    const state = await page.evaluate(() => {
      let p = {}; try { p = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}'); } catch (e) {}
      return { last: (p.alarm290 || {}).last || '', skip: (p.alarm290 || {}).skip || '' };
    });
    await ctx.close();
    return { said: (said || '').trim(), ...state };
  }

  try {
    const quiet = await run(PREFS());
    assert.equal(quiet.last, '2026-12-18', 'the day is marked as rung, so the alarm cannot fire again today - it was ' + quiet.last);
    assert.match(quiet.said, /Quiet hours are on - the 5:45\s?AM alarm did not ring/,
      'an alarm that quiet hours swallowed says so, the way Play at time does; the toast said: ' + JSON.stringify(quiet.said));

    const skipped = await run(PREFS({ alarm290: { on: true, hh: 5, mm: 45, last: '', src: '', skip: '2026-12-18', days: [], vol: 0 } }));
    assert.equal(skipped.skip, '', 'a skip you asked for is used up');
    assert.doesNotMatch(skipped.said, /alarm did not ring/,
      'an alarm you skipped yourself says nothing about quiet hours; the toast said: ' + JSON.stringify(skipped.said));

    console.log('PASS: the quiet-hours alarm says it did not ring (' + JSON.stringify(quiet.said) + '), and a skip stays a skip.');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.stack || e); process.exitCode = 1; });

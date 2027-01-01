// Round 17320 (w11): the history row this guard seeds used id 'v1', which the app's validItem() drops, so the totals
// line it checks was built from an EMPTY history - the language assertion covered a degenerate case. The id is a real
// 11-character one now, so the line carries real numbers in the chosen language.
// Round 8731: two lines on the Watch stats card were English inside a Hindi or Gujarati sentence.
//
// Measured on a seeded device (three days this month, three days last month, two hours holding the same watching):
//   Hindi  "Vs last month: +168% · नवंबर 3-15 · 40 मि" and "Peak hours: सुबह 9, शाम 8 · 50% प्रत्येक"
//   Gujarati the same shape.
// Two different causes in one batch. "Vs last month" had a row, but registered by a block that runs long after the card
// has painted, so the card asked before the row existed. "Peak hours" - the line for two hours holding the same
// watching - had no row at all, while the single-peak line beside it read in Hindi, which is the worst shape: one line
// in the reader's language and its twin in English. Both are in the main table now, using the words the app already
// has for "Peak hour".
//
// The batch is two rows. What it asserts: with equal peaks and a previous month present, both lines carry no Latin word
// in hi and gu, and both keep their figures.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
// Round 13257: this guard's expectation was a function of today. The app compares the elapsed days of this month
// against the same days of last month, so with the seed's last-month days at 3, 10 and 17 the expected +168% and
// the 3-15 range are what it computes only while today is the 15th - the guard was green on the 15th and red from
// the 16th, and nothing in the app changed. The seed and the page now share one fixed day, noon on the 15th, so the
// figure and the range are the same every day the guard runs.
const NOW = (() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 15, 12, 0, 0); })();
const back = (n) => { const d = new Date(NOW); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED = { total: 96430, plays: 9, videos: { v1: { secs: 3725 }, v2: { secs: 1800 }, v3: { secs: 905 } }, days: {}, hours: {} };
SEED.days[dk(back(0))] = 3725; SEED.days[dk(back(1))] = 1800; SEED.days[dk(back(2))] = 905;
const pm = new Date(NOW.getFullYear(), NOW.getMonth() - 1, 1);
for (const d of [3, 10, 17]) { const x = new Date(pm.getFullYear(), pm.getMonth(), d); SEED.days[dk(x)] = 1200; }
for (let h = 0; h < 24; h++) SEED.hours[h] = (h === 9 || h === 20) ? 3600 : 0;

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};

  for (const lang of ['en', 'hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.clock.setFixedTime(NOW);   // round NUM: the page and the seed agree on the day
    await ctx.addInitScript(([st, lg]) => {
      try {
        localStorage.setItem('vp-stats.v1', JSON.stringify(st));
        localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'vvvvvvvvvv1', title: 'A', ts: Date.now() - 3e6, t: 3725, dur: 4000, done: true }], favs: [], queue: [], later: [] }));
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
      } catch (e) {}
    }, [SEED, lang]);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    const opened = await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (!b) return false; b.click(); return true; });
    assert.equal(opened, true, 'no stats button');
    await p.waitForTimeout(600);
    read[lang] = await p.evaluate(() => ({
      cmp: (document.getElementById('statsMonthCmp') || {}).textContent || '',
      peak: (document.getElementById('statsPeakHour') || {}).textContent || ''
    }));
    await ctx.close();
  }
  srv.close();

  check('the seed produced both lines in English', () => {
    assert.match(read.en.cmp, /Vs last month:/, 'month-compare line reads ' + JSON.stringify(read.en.cmp));
    assert.match(read.en.peak, /Peak hours:/, 'peak line reads ' + JSON.stringify(read.en.peak));
  });

  const latin = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z]+/g) || []);
  for (const lang of ['hi', 'gu']) {
    check(lang + ': the month-compare line is in the reader\'s language', () =>
      assert.deepEqual(latin(read[lang].cmp), [], 'reads ' + JSON.stringify(read[lang].cmp)));
    check(lang + ': the two-peak line is in the reader\'s language', () =>
      assert.deepEqual(latin(read[lang].peak), [], 'reads ' + JSON.stringify(read[lang].peak)));
    check(lang + ': both lines kept their figures', () => {
      assert.match(read[lang].cmp, /168%/);
      assert.match(read[lang].peak, /50%/);
    });
  }

  await browser.close();
  if (failed) { console.log('round 8731: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8731: PASS');
})().catch(e => { console.log('round 8731: harness error ' + e.message); process.exit(2); });

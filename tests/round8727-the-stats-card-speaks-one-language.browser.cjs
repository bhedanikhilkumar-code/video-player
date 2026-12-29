// Round 8727: the Watch stats card must be in one language, the one the person picked.
//
// Measured on a seeded device with three days of watching (3725 s, 1800 s and 905 s), first open of the panel:
//   English  "1 hr 47 min watched . 3 YouTube plays . 3 YouTube videos" / "This month: ..." / "Daily average: ..."
//   Hindi    "1 घं 47 मि देखा . 3 YouTube बार . 3 YouTube videos" / "This month: ..." / "Daily average: ..."
//   Gujarati "1 કલાક 47 મિ જોયું . 3 YouTube વાર . 3 YouTube videos" / "This month: ..." / "Daily average: ..."
// The numbers were right in all three and English was the right language to be reading them in - its words are the
// words the code writes. The other two carried the same correct numbers with English words inside the sentence, and
// which words stayed English depended on which other cards the device had opened first: "videos" was registered by a
// function in the snapshot builder, "days" by the repeat-titles list, "This month" and "Daily average" by blocks that
// run later still. Those four words are in the main table now.
//
// What this asserts: in Hindi and Gujarati the card carries no Latin word except the brand YouTube, the four words
// read in the chosen language, and the numbers are the same in all three - so the fix cannot pass by changing the
// numbers, and it cannot pass by leaving one language behind.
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
        const type = ext === '.html' ? 'text/html' : ext === '.js' ? 'text/javascript' : ext === '.css' ? 'text/css' : 'application/octet-stream';
        r.setHeader('content-type', type); r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const DAY = 86400000;
const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayBack = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED_STATS = { total: 6430, plays: 3, videos: { v0000000001: { secs: 3725 }, v0000000002: { secs: 1800 }, v0000000003: { secs: 905 } }, days: {} };
SEED_STATS.days[dk(dayBack(0))] = 3725; SEED_STATS.days[dk(dayBack(1))] = 1800; SEED_STATS.days[dk(dayBack(2))] = 905;
const now = Date.now();
const SEED_LIB = {
  hist: [
    { id: 'v0000000001', title: 'Alpha', ts: now - 3600e3, t: 3725, dur: 4000, done: true },
    { id: 'v0000000002', title: 'Beta', ts: now - DAY - 3600e3, t: 1800, dur: 1800, done: true },
    { id: 'v0000000003', title: 'Gamma', ts: now - 2 * DAY - 3600e3, t: 905, dur: 900, done: false }
  ],
  favs: [], queue: [], later: []
};

const LINES = ['statsTotal', 'statsMonth', 'statsAvg', 'statsWend', 'statsPerPlay', 'statsBest', 'statsToday', 'statsYest', 'statsWeek', 'statsInsight'];

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };
  const read = {};

  for (const lang of ['en', 'hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(([lib, st, lg]) => {
      try {
        localStorage.setItem('vp-library.v1', JSON.stringify(lib));
        localStorage.setItem('vp-stats.v1', JSON.stringify(st));
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
      } catch (e) {}
    }, [SEED_LIB, SEED_STATS, lang]);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    const opened = await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (!b) return false; b.click(); return true; });
    assert.equal(opened, true, 'no stats button on the page');
    await p.waitForTimeout(600);
    read[lang] = await p.evaluate((ids) => {
      const o = {};
      for (const id of ids) { const e = document.getElementById(id); if (e) o[id] = (e.textContent || '').replace(/\s+/g, ' ').trim(); }
      return o;
    }, LINES);
    await ctx.close();
  }
  srv.close();

  // 1. the seed really reached the card: the English panel counts the three plays it was given
  check('the seeded watching reached the card', () => assert.match(read.en.statsTotal || '', /1 hr 47 min watched/));

  // 2. the numbers are the same in all three languages - the fix may not move a figure to make a label fit
  // word order differs by language ("3 days since Dec 13" reads "13 दिस॰ 2026 से 3 दिन"), so the figures are compared
  // as a set - the same numbers in the same quantities, not the same left-to-right order
  const nums = (t) => (t.match(/\d+/g) || []).sort().join(',');
  for (const id of ['statsTotal', 'statsMonth', 'statsAvg', 'statsPerPlay']) {
    check('the numbers on ' + id + ' are the same in en, hi and gu', () =>
      assert.equal(nums(read.hi[id] || ''), nums(read.en[id] || ''), 'hi ' + JSON.stringify(read.hi[id]) + ' vs en ' + JSON.stringify(read.en[id])));
    check('the numbers on ' + id + ' are the same in gu as in en', () =>
      assert.equal(nums(read.gu[id] || ''), nums(read.en[id] || ''), 'gu ' + JSON.stringify(read.gu[id]) + ' vs en ' + JSON.stringify(read.en[id])));
  }

  // 3. no English words inside the Hindi or Gujarati card, except the brand the app keeps in Latin on purpose
  const latinWords = (t) => (t.replace(/YouTube/g, '').match(/[A-Za-z]+/g) || []);
  for (const lang of ['hi', 'gu']) {
    for (const id of LINES) {
      check(lang + ' ' + id + ' carries no English word', () => {
        const left = latinWords(read[lang][id] || '');
        assert.deepEqual(left, [], id + ' reads ' + JSON.stringify(read[lang][id]) + ' - English left: ' + JSON.stringify(left));
      });
    }
  }

  // 4. the four words that were English on first open now read in the chosen language
  const wanted = {
    hi: { total: 'वीडियो', month: 'इस महीने', avg: 'दैनिक औसत', days: 'दिन' },
    gu: { total: 'વીડિયો', month: 'આ મહિને', avg: 'દૈનિક સરેરાશ', days: 'દિવસ' }
  };
  for (const lang of ['hi', 'gu']) {
    check(lang + ' names the video count in its own words', () => assert.match(read[lang].statsTotal || '', new RegExp(wanted[lang].total)));
    check(lang + ' names the month in its own words', () => assert.match(read[lang].statsMonth || '', new RegExp(wanted[lang].month)));
    check(lang + ' names the daily average in its own words', () => assert.match(read[lang].statsAvg || '', new RegExp(wanted[lang].avg)));
    check(lang + ' names the day count in its own words', () => assert.match(read[lang].statsAvg || '', new RegExp(wanted[lang].days)));
  }

  await browser.close();
  if (failed) { console.log('round 8727: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8727: PASS');
})().catch(e => { console.log('round 8727: harness error ' + e.message); process.exit(2); });

// Round 8728: a language stored before this session must be asked for at boot, before the cards that print its words
// paint.
//
// Measured on the built artifact at a3911236: the build moves the larger translation rows out of app-1 into
// per-language packs (dist app-1 has no "Yesterday" row at all), the packs are requested only by __vpNeedLang, and
// its three callers are the language button, __vpSetLangOnce and the first-run picker. A person who had already
// picked Hindi therefore booted into "Yesterday: 30 मि" and "Daily average: 35 मि · 3 days since 13 दिस॰ 2026" -
// English words inside a Hindi sentence - right until they pressed the language button.
//
// This runs on the source page, which is what the gate can run, and gives it the shape the build produces: the same
// two meta tags the build puts in index.html, and a stand-in pack served at the name those tags point to. What it
// asserts is the behaviour the fix owes: the app asks for the language it has stored, and the totals line is already
// in that language at its FIRST paint - a card that paints English and corrects itself a moment later is the same
// false-then-true screen this lane has been removing all night.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
// a pack row is one string per language, which is the shape the build writes - see lang-hi.<hash>.js
const PACK = {
  hi: { 'Daily average': 'पैक-औसत' },
  gu: { 'Daily average': 'પેક-સરેરાશ' }
};

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const m = /^lang-(hi|gu)\.js$/.exec(rel);
        if (m) {
          r.setHeader('content-type', 'text/javascript; charset=utf-8');
          r.end('(window.__vpLangPacks=window.__vpLangPacks||{})["' + m[1] + '"]=' + JSON.stringify(PACK[m[1]]) + ';');
          return;
        }
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        if (rel === 'index.html') {
          const html = fs.readFileSync(f, 'utf8').replace('</head>',
            '<meta name="vp-lang-hi" content="lang-hi.js"><meta name="vp-lang-gu" content="lang-gu.js"></head>');
          r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(html); return;
        }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.css' ? 'text/css; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

const DAY = 86400000;
const dk = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayBack = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED_STATS = { total: 6430, plays: 3, videos: { v1: { secs: 3725 }, v2: { secs: 1800 }, v3: { secs: 905 } }, days: {} };
SEED_STATS.days[dk(dayBack(0))] = 3725; SEED_STATS.days[dk(dayBack(1))] = 1800; SEED_STATS.days[dk(dayBack(2))] = 905;
const now = Date.now();
const SEED_LIB = { hist: [
  { id: 'v1', title: 'Alpha', ts: now - 3600e3, t: 3725, dur: 4000, done: true },
  { id: 'v2', title: 'Beta', ts: now - DAY - 3600e3, t: 1800, dur: 1800, done: true },
  { id: 'v3', title: 'Gamma', ts: now - 2 * DAY - 3600e3, t: 905, dur: 900, done: false }
], favs: [], queue: [], later: [] };

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  for (const lang of ['hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(([lib, st, lg]) => {
      try {
        localStorage.setItem('vp-library.v1', JSON.stringify(lib));
        localStorage.setItem('vp-stats.v1', JSON.stringify(st));
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
      } catch (e) {}
      // the line the card prints its words on, read after boot
      window.__line8728 = () => { const el = document.getElementById('statsTotal'); return el ? (el.textContent || '').trim() : ''; };
    }, [SEED_LIB, SEED_STATS, lang]);

    const p = await ctx.newPage();
    const asked = [];
    p.on('request', (r) => { if (/lang-(hi|gu)\.js$/.test(r.url())) asked.push(r.url().split('/').pop()); });
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    const read = await p.evaluate(() => ({ line: window.__line8728(), avg: (document.getElementById('statsAvg') || {}).textContent || '', packs: Object.keys(window.__vpLangPacks || {}) }));

    check(lang + ': the app asked for the language it has stored', () =>
      assert.ok(asked.indexOf('lang-' + lang + '.js') >= 0, 'requests seen: ' + JSON.stringify(asked)));
    check(lang + ': the pack is in the app', () =>
      assert.ok(read.packs.indexOf(lang) >= 0, 'packs: ' + JSON.stringify(read.packs)));
    check(lang + ': the totals line is in the chosen language, with no English word left in it', () => {
      assert.ok(read.line, 'the totals line is empty');
      const left = (read.line.replace(/YouTube/g, '').match(/[A-Za-z]+/g) || []);
      assert.deepEqual(left, [], 'the line reads ' + JSON.stringify(read.line));
    });
    check(lang + ': a word the pack carries is printed whole, not one character of it', () => {
      const avg = read.avg || '';
      assert.ok(avg.indexOf(PACK[lang]['Daily average']) === 0,
        'the daily-average line reads ' + JSON.stringify(avg));
    });
    check(lang + ': the numbers are still there', () => assert.match(read.line, /1 .*47/));
    await ctx.close();
  }

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8728: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8728: PASS');
})().catch(e => { console.log('round 8728: harness error ' + e.message); process.exit(2); });

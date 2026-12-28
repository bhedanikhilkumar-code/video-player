// Round 8729: a word the pack does not carry must fall back to English, never to nothing.
//
// Same class as round 8728's single-character row: a word that prints as nothing is as broken as one that prints as
// one letter, and both come from reading a pack row as if it were the pair the inline table carries. Measured on the
// source page with a stand-in pack of single-string rows, Hindi stored:
//   - a row the pack omits ("Daily average") keeps the inline row: the card reads "दैनिक औसत: 35 मि ...";
//   - a row the pack carries empty ("Best day": "") prints the English word: "Best day: मंगल, 15 दिस॰ · 1 घं 2 मि".
// This is a pin, not a fix: T() already returns the English key for a missing row and for a falsy one, so the round
// changes no behaviour. It exists so a later change to T() cannot start printing an empty label.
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
        const m = /^lang-(hi|gu)\.js$/.exec(rel);
        if (m) {
          // one row omitted on purpose, one row carried empty on purpose
          r.setHeader('content-type', 'text/javascript; charset=utf-8');
          r.end('(window.__vpLangPacks=window.__vpLangPacks||{})["' + m[1] + '"]={"Best day":"","videos":"' + (m[1] === 'hi' ? 'वीडियो' : 'વિડિયો') + '"};');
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  const ctx = await browser.newContext({ serviceWorkers: 'block' });
  await ctx.addInitScript((st) => {
    try {
      localStorage.setItem('vp-stats.v1', JSON.stringify(st));
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'hi' }));
    } catch (e) {}
  }, SEED_STATS);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1000);
  const read = await p.evaluate(() => ({
    best: (document.getElementById('statsBest') || {}).textContent || '',
    avg: (document.getElementById('statsAvg') || {}).textContent || '',
    packs: Object.keys(window.__vpLangPacks || {})
  }));

  check('the stand-in pack really loaded', () => assert.ok(read.packs.indexOf('hi') >= 0, 'packs: ' + JSON.stringify(read.packs)));
  check('a row the pack carries empty prints the English word, not nothing', () => {
    assert.match(read.best, /Best day:/, 'the best-day line reads ' + JSON.stringify(read.best));
    assert.ok(!/^:/.test(read.best.trim()), 'the label is missing');
  });
  check('a row the pack omits keeps the inline word', () => {
    assert.match(read.avg, /दैनिक औसत/, 'the daily-average line reads ' + JSON.stringify(read.avg));
  });
  check('neither line lost its figure', () => {
    assert.match(read.best, /1 .*2/);
    assert.match(read.avg, /35/);
  });

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8729: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8729: PASS');
})().catch(e => { console.log('round 8729: harness error ' + e.message); process.exit(2); });

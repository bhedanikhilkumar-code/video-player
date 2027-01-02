// Round 17328 (w11): these history rows used ids 'v1'/'v2', which validItem() drops, so the stats card was checked on an
// empty history. Real 11-character ids now, so the card carries real numbers in one language.
// Round 8733: the words the app writes into a file, not only the ones it paints.
//
// Measured by generating both files in Hindi and in Gujarati and reading what the app produced:
//   - the copied text is the card's own lines: fully translated, only the brand left in Latin;
//   - the spreadsheet's header row is the column contract (type, date_or_video_id, title, seconds_watched, plays,
//     link), which stays as it is on purpose - it is what a spreadsheet reads, and translating it would break the
//     file for anything that opens it;
//   - the rows under it are translated, including the note row, and every row still holds six columns in both
//     languages, which is what keeps the file openable.
// So this is a pin rather than a fix: nothing here was English that should not have been. It exists because a file
// outlives the screen - a wrong header is harder to notice than a wrong label - and because the column count is the
// property a translation pass can quietly break by putting a comma inside a cell.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const HEADER = 'type,date_or_video_id,title,seconds_watched,plays,link';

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
const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED = { total: 96430, plays: 9, videos: { v1: { secs: 3725 }, v2: { secs: 1800 }, v3: { secs: 905 } }, days: {}, hours: {} };
SEED.days[dk(back(0))] = 3725; SEED.days[dk(back(1))] = 1800; SEED.days[dk(back(2))] = 905;
for (let h = 0; h < 24; h++) SEED.hours[h] = (h === 20) ? 5400 : 0;

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  for (const lang of ['hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', permissions: ['clipboard-read', 'clipboard-write'] });
    await ctx.addInitScript(([st, lg]) => {
      try {
        localStorage.setItem('vp-stats.v1', JSON.stringify(st));
        localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [{ id: 'vvvvvvvvvv1', title: 'A', ts: Date.now() - 3e6, t: 3725, dur: 4000, done: true }], favs: [], queue: [], later: [] }));
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
      } catch (e) {}
      window.__cap = { csv: null, copy: null };
      const oc = URL.createObjectURL;
      URL.createObjectURL = function (bl) { try { bl.text().then((t) => { window.__cap.csv = t; }); } catch (e) {} return oc.call(URL, bl); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        const o = navigator.clipboard.writeText.bind(navigator.clipboard);
        navigator.clipboard.writeText = function (t) { window.__cap.copy = t; return o(t); };
      }
    }, [SEED, lang]);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(500);
    await p.evaluate(() => { const b = document.getElementById('statsCsvBtn'); if (b) b.click(); });
    await p.waitForTimeout(600);
    await p.evaluate(() => { const b = document.getElementById('statsCopyBtn'); if (b) b.click(); });
    await p.waitForTimeout(600);
    const cap = await p.evaluate(() => window.__cap);
    const latin = (t) => [...new Set(((t || '').replace(/YouTube/g, '').match(/[A-Za-z][A-Za-z'’\-]+/g) || []))];

    check(lang + ': the copied text is in the chosen language', () => {
      assert.ok(cap.copy && cap.copy.length > 60, 'nothing was copied');
      assert.deepEqual(latin(cap.copy), [], 'English in the copied text: ' + JSON.stringify(latin(cap.copy)));
    });
    check(lang + ': the file keeps its column contract', () => {
      assert.ok(cap.csv, 'no file was produced');
      const rows = cap.csv.split('\r\n').filter((l) => l.length);
      assert.equal(rows[0], HEADER, 'header row reads ' + JSON.stringify(rows[0]));
      const counts = [...new Set(rows.map((l) => l.split(',').length))];
      assert.deepEqual(counts, [6], 'rows hold these column counts: ' + JSON.stringify(counts));
      assert.ok(rows.length > 3, 'only ' + rows.length + ' rows written');
    });
    check(lang + ': the file\'s own words are in the chosen language', () => {
      const rows = cap.csv.split('\r\n').filter((l) => l.length).slice(1); // the header is the column contract
      const text = rows.map((l) => l.split(',').slice(1, 3).join(' ')).join(' ');
      const left = latin(text).filter((w) => !/^(https|youtu|be)$/i.test(w));
      assert.deepEqual(left, [], 'English inside the rows: ' + JSON.stringify(left));
    });
    await ctx.close();
  }

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8733: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8733: PASS');
})().catch(e => { console.log('round 8733: harness error ' + e.message); process.exit(2); });

// Round 8734: one column holds one kind of value.
//
// Measured before the fix, generating the file in Hindi: the date_or_video_id column held "2026-12-13" in the day rows
// and "13 दिस॰ से दिन की पंक्तियाँ" in the total row - a date in one row and a Hindi sentence in another, in the same
// column. A person filtering that column by date gets a sentence back, months later when nothing on screen explains it.
//
// The shape now: the total row leaves the column empty, the sentence about where the day rows start moves to the note
// row (which exists for explaining the file and is already translated), and the column holds only dates and video ids.
//
// Asserted in en, hi and gu: no value in that column contains a space, day and hour rows carry ISO dates, the total row
// is identifiable by its type cell with an empty date cell, and the note row still states where the day rows start, so
// the gap round 8504 protects is still explained in the file.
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
const back = (n) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - n); return d; };
const SEED = { total: 96430, plays: 9, videos: { dQw4w9WgXcQ: { secs: 3725, plays: 3, title: 'A video' } }, days: {}, hours: {} };
SEED.days[dk(back(0))] = 3725; SEED.days[dk(back(1))] = 1800; SEED.days[dk(back(2))] = 905;
for (let h = 0; h < 24; h++) SEED.hours[h] = (h === 20) ? 5400 : 0;

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  let failed = 0;
  const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

  for (const lang of ['en', 'hi', 'gu']) {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.addInitScript(([st, lg]) => {
      try {
        localStorage.setItem('vp-stats.v1', JSON.stringify(st));
        localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: lg }));
      } catch (e) {}
      window.__csv = null;
      const oc = URL.createObjectURL;
      URL.createObjectURL = function (bl) { try { bl.text().then((t) => { window.__csv = t; }); } catch (e) {} return oc.call(URL, bl); };
    }, [SEED, lang]);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(700);
    await p.evaluate(() => { const b = document.getElementById('statsBtn'); if (b) b.click(); });
    await p.waitForTimeout(400);
    await p.evaluate(() => { const b = document.getElementById('statsCsvBtn'); if (b) b.click(); });
    await p.waitForTimeout(600);
    const csv = await p.evaluate(() => window.__csv);
    await ctx.close();
    assert.ok(csv, lang + ': no file was produced');
    const rows = csv.split('\r\n').filter((l) => l.trim()).map((l) => l.split(','));

    check(lang + ': the date column holds no sentence', () => {
      const bad = rows.slice(1).filter((r) => /\s/.test(r[1] || '')).map((r) => r[1]);
      assert.deepEqual(bad, [], 'values with a space in the date column: ' + JSON.stringify(bad));
    });
    check(lang + ': day rows carry ISO dates and hour rows carry an hour', () => {
      const days = rows.filter((r) => r[0] === 'day'), hours = rows.filter((r) => r[0] === 'hour');
      assert.ok(days.length > 0, 'no day rows');
      assert.deepEqual(days.filter((r) => !/^\d{4}-\d{2}-\d{2}$/.test(r[1] || '')).map((r) => r[1]), [], 'day rows are not ISO dates');
      assert.deepEqual(hours.filter((r) => !/^\d{2}:00$/.test(r[1] || '')).map((r) => r[1]), [], 'hour rows are not an hour');
    });
    check(lang + ': the total row is identifiable by its type and leaves the date empty', () => {
      const total = rows.find((r) => r[0] === 'total');
      assert.ok(total, 'no total row');
      assert.equal(total[1], '', 'total row date cell reads ' + JSON.stringify(total[1]));
      assert.ok(Number(total[3]) > 0, 'total row lost its figure');
    });
    check(lang + ': the file still says where the day rows start', () => {
      const note = rows.find((r) => r[0] === 'note');
      assert.ok(note, 'no note row');
      assert.match(note[2] || '', /\d/, 'the note row does not name a date: ' + JSON.stringify(note[2]));
    });
  }

  await browser.close();
  srv.close();
  if (failed) { console.log('round 8734: ' + failed + ' failed'); process.exit(1); }
  console.log('round 8734: PASS');
})().catch(e => { console.log('round 8734: harness error ' + e.message); process.exit(2); });

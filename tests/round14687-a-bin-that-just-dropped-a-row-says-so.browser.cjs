// Round 14687 (w2): an emptied bin does not claim nothing was removed, and the countdown counts the row's own days.
//
// Measured on the base, fixed clock, one seeded row 30.5 days old: the bin dropped the row, said "The recently removed
// list keeps 30 days - the oldest item was dropped." and then, in the same panel, "Nothing removed lately. Videos you
// take out of Favourites or Watch later wait here for 30 days." - the two lines contradict each other in the one state
// where the person most wants to know what happened.
//
// And with a row 29.99 days old the row read "30 days ago · 1 day left": the age half counts calendar days (round
// 14637) and the countdown counted exact 24-hour blocks rounded up, so the two halves of one row disagreed about which
// day it is. This guard pins both: the emptied bin's lines, and the two halves of a row agreeing on every age.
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
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

// the page clock is fixed at noon on 27 Dec 2026; rows are seeded that many days before it
async function openBin(browser, origin, ages) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((ages) => { try {
    var fixed = new Date(2026, 11, 27, 12, 0, 0).getTime();
    var RealDate = Date;
    function FixedDate(a, b, c, d, e, f, g) {
      if (!(this instanceof FixedDate)) return new RealDate(fixed).toString();
      if (arguments.length === 0) return new RealDate(fixed);
      if (arguments.length === 1) return new RealDate(a);
      return new RealDate(a, b === undefined ? 0 : b, c === undefined ? 1 : c, d || 0, e || 0, f || 0, g || 0);
    }
    FixedDate.prototype = RealDate.prototype;
    FixedDate.now = function () { return fixed; };
    FixedDate.parse = RealDate.parse; FixedDate.UTC = RealDate.UTC;
    window.Date = FixedDate;
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-bin.v1', JSON.stringify(ages.map(function (age, i) {
      return { at: fixed - age * 86400000, list: 'later', item: { id: 'dQw4w9WgXcQ', title: 'A parked video' } };
    })));
  } catch (e) {} }, ages);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  await p.evaluate(() => { const b = document.getElementById('binBtn'); if (b) b.click(); });
  await p.waitForTimeout(300);
  const out = await p.evaluate(() => {
    const panel = document.getElementById('binPanel');
    const text = panel ? (panel.textContent || '').replace(/\s+/g, ' ').trim() : '';
    const rows = panel ? Array.from(panel.querySelectorAll('.bin-row')).map((r) => (r.textContent || '').replace(/\s+/g, ' ').trim()) : [];
    const lefts = panel ? Array.from(panel.querySelectorAll('.bin-left')).map((x) => (x.textContent || '').trim()) : [];
    const ages = panel ? Array.from(panel.querySelectorAll('.bin-age')).map((x) => (x.textContent || '').trim()) : [];
    return { text, rows, lefts, ages, dropped: text.indexOf('the oldest item was dropped') >= 0 || text.indexOf('older items were dropped') >= 0 };
  });
  await ctx.close();
  return out;
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. a row past the deadline: the bin really drops it, says so, and does not then claim nothing was removed
  const dropped = await openBin(browser, origin, [30.5]);
  assert.equal(dropped.rows.length, 0, 'the row past 30 days is really gone: ' + JSON.stringify(dropped));
  assert.equal(dropped.dropped, true, 'the panel says the oldest item was dropped: ' + JSON.stringify(dropped));
  assert.equal(dropped.text.indexOf('Nothing removed lately') < 0, true,
    'the emptied bin does not say nothing was removed when it just dropped one: ' + JSON.stringify(dropped.text));
  assert.equal(dropped.text.indexOf('wait here for 30 days') >= 0, true,
    'the hint about how rows get here is still there: ' + JSON.stringify(dropped.text));

  // 2. a bin that was simply never used still says nothing was removed
  const empty = await openBin(browser, origin, []);
  assert.equal(empty.text.indexOf('Nothing removed lately') >= 0, true,
    'an untouched empty bin still says nothing was removed lately: ' + JSON.stringify(empty.text));
  assert.equal(empty.dropped, false, 'and it says nothing about a drop: ' + JSON.stringify(empty.text));

  // 3. the two halves of one row agree: a fresh row, one with half its time gone, one on its last calendar day
  const fresh = await openBin(browser, origin, [0]);
  assert.equal(fresh.lefts[0], '\u00b7 30 days left', 'a fresh removal has its whole 30 days: ' + JSON.stringify(fresh));
  assert.equal(fresh.ages[0], '\u00b7 today', 'and its age is today: ' + JSON.stringify(fresh));

  const half = await openBin(browser, origin, [15]);
  assert.equal(half.lefts[0], '\u00b7 15 days left', 'half the time gone is 15 days left: ' + JSON.stringify(half));
  assert.equal(half.ages[0], '\u00b7 15 days ago', 'and 15 days ago: ' + JSON.stringify(half));

  const lastDay = await openBin(browser, origin, [29.5]);
  assert.equal(lastDay.ages[0], '\u00b7 29 days ago', 'a row 29.5 days old says 29 days ago: ' + JSON.stringify(lastDay));
  assert.equal(lastDay.lefts[0], '\u00b7 1 day left', 'and a day left: ' + JSON.stringify(lastDay));

  // 29.99 days old: the calendar says 30 days ago, so the countdown must not claim a whole day is left
  const sameDay = await openBin(browser, origin, [29.99]);
  assert.equal(sameDay.ages[0], '\u00b7 30 days ago', 'a row 29.99 days old says 30 days ago: ' + JSON.stringify(sameDay));
  assert.equal(sameDay.lefts[0], '\u00b7 less than a day left',
    'and its countdown agrees with that day, not a whole day left: ' + JSON.stringify(sameDay));

  await browser.close(); srv.close();
  console.log('round14687: an emptied bin does not claim nothing was removed, and both halves of a row count the same days -',
    JSON.stringify({ dropped: dropped.text, sameDay }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

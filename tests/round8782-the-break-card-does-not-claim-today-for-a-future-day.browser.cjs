// Round 8782 (w6): the break card said "Watched today" when every watched day was ahead of now.
//
// The line took `since <= 0` for "Watched today", so a negative difference - a stamp ahead of today, from a phone whose
// clock moved back or a backup from a device set differently - claimed the person had watched today. The same card's
// next line said "Watched on 0 of the last 30 days", so the card contradicted itself on one screen. A stamp ahead of now
// names the day it carries now, with the formatter the day headings already use, which is true whatever moved the clock.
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

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  // Every watched day is AHEAD of the clock: what a phone looks like after its clock moves back.
  await ctx.addInitScript(() => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    if (!localStorage.getItem('vp-stats.v1')) {
      var d = new Date(), days = {}, key = function (off) {
        var t = new Date(d.getTime() + off * 86400000);
        return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
      };
      [1, 2, 3, 5, 6, 7, 8].forEach(function (off) { days[key(off)] = 600; });
      // The stats loader only accepts an object carrying a videos map; without it the app runs on an empty stats.
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4200, plays: 14, videos: {}, days: days, firstDay: key(1) }));
    }
  } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1300);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const card = await p.evaluate(() => {
    const c = document.getElementById('breakCard');
    const lines = c ? Array.from(c.querySelectorAll('p,div,span')).filter((x) => x.children.length === 0)
      .map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter(Boolean) : [];
    const ahead = new Date(Date.now() + 86400000);
    return { clock: new Date().toString().slice(0, 24), lines: lines,
      aheadDay: String(ahead.getDate()), aheadMonth: ahead.toLocaleDateString('en-US', { month: 'short' }) };
  });
  assert.ok(card.lines.length >= 2, 'the break card rendered its lines: ' + JSON.stringify(card));

  const watchedToday = card.lines.find((l) => /^Watched today$/i.test(l));
  const countLine = card.lines.find((l) => /watched on .* of the last 30 days/i.test(l));
  assert.ok(countLine, 'the card counts the days it watched: ' + JSON.stringify(card.lines));

  // 1. The card must not claim today for a stamp that is not today.
  assert.equal(watchedToday, undefined, 'the card does not say "Watched today" when nothing was watched today: ' + JSON.stringify(card.lines));
  // 2. The two lines must not contradict each other: a zero count and "watched today" cannot both be true.
  assert.ok(!(watchedToday && /watched on 0 of the last 30 days/i.test(countLine)), 'the two lines on the card agree with each other: ' + JSON.stringify(card.lines));
  // 3. It names the day the stamp carries instead.
  const named = card.lines.find((l) => /^Last watched [A-Z][a-z]{2}, /.test(l));
  assert.ok(named, 'the last-watched line names a day instead of saying today or yesterday: ' + JSON.stringify(card.lines));

  await browser.close(); srv.close();
  console.log('round8782: the break card names a day ahead of now instead of claiming today -', JSON.stringify(card));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// Round 14629 (w2): the break card says "Watched today" only when it was watched today.
//
// Round 8782 wrote this guard for a card that read a future day as today. Round 9934 then dropped every day that has not
// happened at the point the days are read, so a store of nothing but future days now reaches the card as no watching at
// all and the card says so - the old guard's fixture could no longer reach the code it was written for, and it failed on
// "the card counts the days it watched". This guard asks the question in the shape the app now has it: a store with real
// watching behind and a future day among it must name the real day and never today, and a store with today in it must say
// "Watched today", so the rule is pinned in both directions.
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

function daysFixture(offsets) {
  const d = new Date(), days = {};
  const key = (off) => {
    const t = new Date(d.getTime() + off * 86400000);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0');
  };
  offsets.forEach((off) => { days[key(off)] = 600; });
  return { days, firstKey: key(Math.min.apply(null, offsets)) };
}

async function readCard(browser, origin, offsets) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const fixture = daysFixture(offsets);
  await ctx.addInitScript((fx) => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
    if (!localStorage.getItem('vp-stats.v1')) {
      localStorage.setItem('vp-stats.v1', JSON.stringify({ total: 4200, plays: 14, videos: {}, days: fx.days, firstDay: fx.firstKey }));
    }
  } catch (e) {} }, fixture);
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
    return { lines };
  });
  await ctx.close();
  return card.lines;
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });

  // 1. real watching behind, and a day that has not happened among it: the card names the real day, never today
  const behind = await readCard(browser, origin, [-1, -3, -5, 2]);
  assert.ok(behind.length >= 2, 'the break card rendered its lines: ' + JSON.stringify(behind));
  const countLine = behind.find((l) => /watched on .* of the last 30 days/i.test(l));
  assert.ok(countLine, 'the card counts the days it watched: ' + JSON.stringify(behind));
  assert.equal(behind.find((l) => /^Watched today$/i.test(l)), undefined,
    'the card does not say "Watched today" when the newest watching is yesterday: ' + JSON.stringify(behind));
  assert.ok(behind.find((l) => /^Last watched yesterday$/i.test(l)),
    'the card names the real last day instead: ' + JSON.stringify(behind));
  // the day that has not happened is not counted in the 30-day figure either
  assert.ok(/watched on 3 of the last 30 days/i.test(countLine),
    'the future day is not counted as a day watched in the last 30: ' + JSON.stringify(countLine));

  // 2. and it does say "Watched today" when there was watching today, so the rule is not pinned by silence
  const today = await readCard(browser, origin, [0, -2, -4]);
  assert.ok(today.find((l) => /^Watched today$/i.test(l)),
    'the card says "Watched today" when there was watching today: ' + JSON.stringify(today));

  await browser.close(); srv.close();
  console.log('round14629: the break card says today only for today, and ignores a day that has not happened -',
    JSON.stringify({ behind, today }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

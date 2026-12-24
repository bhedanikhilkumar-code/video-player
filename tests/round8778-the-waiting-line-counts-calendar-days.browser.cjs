// Round 8778 (w6): "waiting 2 days" for a row that had been waiting three.
//
// Round 8777 gave the age words a calendar-day helper. Four sites still counted elapsed 24-hour blocks: the Watch later
// nudge ("Waiting in Watch later: {title} ({n} days)"), the saved-collection row age, and the review card's "days ago".
// At 08:00 a row parked at 23:00 three nights back is 57 hours old, which floors to 2 - and the line told the person it
// had been waiting two days when it had been waiting three.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const H = 3600e3;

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

  // Each case gets its own page and its own clock. Timestamps are relative to the SHIFTED clock, never to the real one.
  async function nudge(clockLocal, hoursBack) {
    const target = clockLocal.getTime();
    const offset = target - Date.now();
    const lib = { queue: [], favs: [], playlists: [], hist: [], later: [{ id: 'M7lc1UVf-VE', title: 'Parked', t: 0, dur: 60, ts: target - hoursBack * H }] };
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(({ lib, offset }) => { try {
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      window.__clockOffset = offset;
      const RD = Date;
      function FD() { if (arguments.length === 0) return new RD(RD.now() + window.__clockOffset); return new RD(...arguments); }
      FD.now = function () { return RD.now() + window.__clockOffset; };
      FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype;
      window.Date = FD;
    } catch (e) {} }, { lib, offset });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    const said = await p.evaluate(() => { const n = document.getElementById('laterNudgeText'); return n ? (n.textContent || '').replace(/\s+/g, ' ').trim() : null; });
    await ctx.close();
    return said;
  }

  // A row parked at 23:00 three nights back, read at 08:00: three calendar days, 57 hours.
  const three = await nudge(new Date(2026, 11, 16, 8, 0, 0), 57);
  assert.ok(three && /waiting in watch later/i.test(three), 'the waiting line is on the page: ' + three);
  assert.match(three, /\(3 days\)/, 'a row parked three nights back has been waiting three days, not two: ' + three);

  // A row parked at 23:00 two nights back, read at 08:00: two calendar days, 33 hours - which the old count floored to
  // one. The line never claims less than a day, so this is the second place the two arithmetics disagree.
  const two = await nudge(new Date(2026, 11, 16, 8, 0, 0), 33);
  assert.match(two || '', /\(2 days\)/, 'a row parked two nights back has been waiting two days, not one: ' + two);

  await browser.close(); srv.close();
  console.log('round8778: the waiting line counts calendar days -', JSON.stringify({ three, two }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

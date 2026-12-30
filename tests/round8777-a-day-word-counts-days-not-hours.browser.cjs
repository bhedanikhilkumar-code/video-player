// Round 8777 (w6): the age words counted hours, so they said "today" about yesterday.
//
// The app has two day arithmetics. histDayLabel compares local midnights and gets the Recently watched headings right.
// Every age word ("Added today", "played yesterday", "Parked today", the backup line, "Saved today") instead uses
// Math.floor((Date.now() - ts) / 86400000) - elapsed 24-hour blocks, floored. At 08:24 a row from 23:24 last night is
// nine hours old, so it reads "Added today"; a row from 02:24 yesterday is thirty hours old and reads "Added today" too.
// A stamp in the future reads "Added today" as well. This test puts a clock in the page, seeds three Watch later rows,
// and reads the words a person reads.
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
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  const now = Date.now();
  // Round 8784: the three stamps are built from the faked clock's own local midnight, not from hour offsets on the real
  // clock. They used to be "now - 17 h" against a clock faked to "now - 8 h", which is 23:24 last night only while the
  // real clock is before 17:00 - after that the same stamp lands on today and the guard failed every evening.
  const shift = -8 * H;
  const fakeNow = new Date(now + shift);
  const dayStart = new Date(fakeNow.getFullYear(), fakeNow.getMonth(), fakeNow.getDate()).getTime();
  const MIN = 60e3;
  const lib = {
    queue: [], favs: [],
    later: [
      { id: 'M7lc1UVf-VE', title: 'LastNight', t: 0, dur: 60, ts: dayStart - 36 * MIN },
      { id: 'aqz-KE-bpKQ', title: 'EarlyYesterday', t: 0, dur: 60, ts: dayStart - 1296 * MIN },
      { id: 'jNQXAC9IVRw', title: 'AheadOfNow', t: 0, dur: 60, ts: dayStart + 1824 * MIN }
    ],
    hist: [], playlists: []
  };
  // 23:24 yesterday, 02:24 yesterday and 06:24 tomorrow, wherever on the clock the suite runs. Seeding runs on every
  // navigation, so the store is only written when the key is absent.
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
  } catch (e) {} }, { lib, offset: shift });

  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(400);

  const words = await p.evaluate(() => {
    const rows = Array.from(document.querySelectorAll('#laterList li'));
    return rows.map((li) => {
      const age = li.querySelector('.later-age');
      const open = li.querySelector('.lib-open');
      return { age: age ? (age.textContent || '').trim() : null, text: open ? (open.textContent || '').replace(/\s+/g, ' ').trim() : '' };
    }).filter((r) => r.age && /added/i.test(r.age));
  });
  const clock = await p.evaluate(() => new Date().toString().slice(0, 24));
  assert.ok(words.length >= 3, 'the three Watch later rows are on the page with their age words: ' + JSON.stringify(words));

  assert.equal(words.length, 3, 'three rows carry an age word: ' + JSON.stringify(words));
  assert.equal(words[0].age, 'Added yesterday', 'a row from 23:24 last night is yesterday, not today (' + clock + '): ' + JSON.stringify(words));
  assert.equal(words[1].age, 'Added yesterday', 'a row from 02:24 yesterday is yesterday by date: ' + JSON.stringify(words));
  assert.doesNotMatch(words[2].age || '', /added today/i, 'a row stamped in the future names its own date instead of claiming today: ' + JSON.stringify(words));
  assert.match(words[2].age || '', /\d/, 'and that date carries a day number: ' + JSON.stringify(words));

  // The two boundaries: a month end and a year end, where the elapsed-hours count and the calendar count disagree by a
  // whole day. Each case gets its own page with its own clock.
  async function boundaryCase(name, targetDate, rowsBack, expected) {
    const ctx2 = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    const offset = targetDate.getTime() - Date.now();
    const rows = rowsBack.map((h, i) => ({ id: ['M7lc1UVf-VE', 'aqz-KE-bpKQ'][i], title: 'R' + i, t: 0, dur: 60, ts: targetDate.getTime() - h * H }));
    await ctx2.addInitScript(({ rows, offset }) => { try {
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      if (!localStorage.getItem('vp-tour.v1')) localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: rows, hist: [], playlists: [] }));
      window.__clockOffset = offset;
      const RD = Date;
      function FD() { if (arguments.length === 0) return new RD(RD.now() + window.__clockOffset); return new RD(...arguments); }
      FD.now = function () { return RD.now() + window.__clockOffset; };
      FD.parse = RD.parse; FD.UTC = RD.UTC; FD.prototype = RD.prototype;
      window.Date = FD;
    } catch (e) {} }, { rows, offset });
    const p2 = await ctx2.newPage();
    await p2.goto(origin + '/', { waitUntil: 'commit' });
    await p2.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p2.waitForTimeout(800);
    await p2.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
    await p2.waitForTimeout(300);
    const said = await p2.evaluate(() => Array.from(document.querySelectorAll('#laterList .later-age')).map((x) => (x.textContent || '').trim()).filter((x) => /added/i.test(x)));
    const clock = await p2.evaluate(() => new Date().toString().slice(0, 24));
    await ctx2.close();
    assert.deepEqual(said, expected, name + ' (' + clock + '): ' + JSON.stringify(said));
  }
  await boundaryCase('month end', new Date(2027, 1, 1, 0, 30, 0), [1.5], ['Added yesterday']);
  await boundaryCase('year end', new Date(2027, 0, 1, 0, 30, 0), [25.5], ['Added 2 days ago']);

  await browser.close(); srv.close();
  console.log('round8777: a day word counts days, not hours -', JSON.stringify({ clock, words }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// Round 14893 (w2): Clear this day says how many pinned rows it kept.
//
// Measured on the base: a day with one plain row and one pinned (kept) row, and another day behind it. Pressing the day's
// "Clear this day" removed the plain row, kept the pinned one - that is what the pin is for - and said "Day removed from
// history." over a day that still had a row in it. The Favourites "Clear watched" chip has named the rows it kept since
// round 7452; this one did not.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';
const DAY = 864e5;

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

async function page(browser, origin, hist) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((seed) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [], hist: seed,
    }));
  } catch (e) {} }, hist);
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  return { ctx, p };
}

const state = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 240 && !/^\/\*/.test(t));
  return {
    hist: (lib.hist || []).map((x) => ({ id: x.id, keep: x.keep320 === true })),
    notes: Array.from(new Set(notes)).slice(0, 3),
  };
});
const pressDay = (p) => p.evaluate(async () => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /clear this day/i.test(x.textContent || ''));
  if (!b) return '(no day chip)';
  b.scrollIntoView({ block: 'center' });
  window.__vpRemoveMoved14416 = false;
  b.click();
  await new Promise((r) => setTimeout(r, 320));
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 240 && !/^\/\*/.test(t));
  return Array.from(new Set(notes)).slice(0, 2).join(' | ');
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const now = Date.now();

  // 1. a pinned row of the day is kept, and the note says so
  let { ctx, p } = await page(browser, origin, [
    { id: A, title: 'A', ts: now - 1000, t: 10, dur: 600, done: true },
    { id: B, title: 'B', ts: now - 2000, t: 10, dur: 600, done: true, keep320: true },
    { id: C, title: 'C', ts: now - 3 * DAY, t: 10, dur: 600, done: true },
  ]);
  const pressed = await pressDay(p);
  const after = await state(p);
  assert.deepEqual(after.hist.map((x) => x.id), [B, C], 'the plain row goes and the pinned row stays: ' + JSON.stringify(after.hist));
  assert.match(String(pressed), /1 pinned video was kept/, 'the note names the row it kept: ' + JSON.stringify(pressed));
  assert.match(String(pressed), /Day removed from history/, 'and still says what it did: ' + JSON.stringify(pressed));
  await ctx.close();

  // 2. no pinned rows in the day: the note carries no kept-count at all
  ({ ctx, p } = await page(browser, origin, [
    { id: A, title: 'A', ts: now - 1000, t: 10, dur: 600, done: true },
    { id: C, title: 'C', ts: now - 3 * DAY, t: 10, dur: 600, done: true },
  ]));
  const pressed2 = await pressDay(p);
  const after2 = await state(p);
  assert.deepEqual(after2.hist.map((x) => x.id), [C], 'the day is gone: ' + JSON.stringify(after2.hist));
  /* Round W16: this case is about the note saying nothing about kept rows when none were kept - not about the note's
     exact wording. It pinned the whole sentence, so the undo hint a later round added to every toast ("Day removed from
     history - press Alt+Z to undo.") turned it red for a reason it does not test, and it failed on any landing that
     touches index.html. It holds the property now: the note still says what it did, and it counts no kept row. eW16staleguard */
  assert.match(String(pressed2), /^Day removed from history\b/, 'and it still says what it did: ' + JSON.stringify(pressed2));
  assert.doesNotMatch(String(pressed2), /\d+ pinned video/, 'and nothing is said about kept rows: ' + JSON.stringify(pressed2));
  await ctx.close();

  await browser.close(); srv.close();
  console.log('round14893: the day-clear note names the pinned rows it kept - ' + JSON.stringify({ kept: pressed, plain: pressed2 }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

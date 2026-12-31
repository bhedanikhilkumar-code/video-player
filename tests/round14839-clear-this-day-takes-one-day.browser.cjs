// Round 14839 (w2): Clear this day takes one day per press, and a refused press says why.
//
// Measured on the base: three history rows over two days, two "Clear this day" chips. The first press took today's two
// rows and said "Day removed from history."; a second press 150 ms later took the other day as well, with the same
// sentence - the day heading goes with its rows, so the next day's chip slides up under the same finger. The chip had
// neither round 14450's 900 ms arm nor a confirm.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';
// Round 16879 (w2): the sentence gained its wait - the app now says "Just removed a day from history - wait a moment,
// then press again for the next one.", which is the same promise with the reason the second press is refused. This
// pin follows the app's own words.
const SAYS = 'Just removed a day from history - wait a moment, then press again for the next one.';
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

async function page(browser, origin) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((DAY) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    const now = Date.now();
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], favs: [], later: [],
      hist: [
        { id: 'AAAAAAAAAAA', title: 'A', ts: now - 1000, t: 10, dur: 600, done: true },
        { id: 'BBBBBBBBBBB', title: 'B', ts: now - 2000, t: 10, dur: 600, done: true },
        { id: 'CCCCCCCCCCC', title: 'C', ts: now - 3 * DAY, t: 10, dur: 600, done: true },
      ],
    }));
  } catch (e) {} }, DAY);
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  return { ctx, p };
}

const state = (p) => p.evaluate(() => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const line = document.getElementById('libListMsg');
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 200 && !/^\/\*/.test(t));
  return {
    hist: (lib.hist || []).map((x) => x.id),
    chips: Array.from(document.querySelectorAll('button')).filter((b) => /clear this day/i.test(b.textContent || '')).length,
    line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '(no line)',
    notes: Array.from(new Set(notes)).slice(0, 3),
    armAge: Date.now() - (window.__vpRemoveArm14416 || 0),
  };
});
// one evaluate for the whole press: the day heading and its chip are rebuilt by the repaint, so nothing is left to race
const pressDay = (p, armNow) => p.evaluate(async (armNow) => {
  const b = Array.from(document.querySelectorAll('button')).find((x) => /clear this day/i.test(x.textContent || ''));
  if (!b) return { ok: false, why: '(no Clear this day chip)' };
  b.scrollIntoView({ block: 'center' });
  // scrolling can make Chrome fire a mousemove over a still pointer, which round 14450's arm reads as the person moving
  // away - the press below is the person staying put, so the arm is told the pointer has not moved
  window.__vpRemoveMoved14416 = false;
  // the arm is a 900 ms clock and this page repaints for longer than that after a day goes, so the case that means to
  // press INSIDE the arm sets the arm to now - otherwise it measures how slow the repaint was, not what a fast press does
  if (armNow) window.__vpRemoveArm14416 = Date.now();
  b.click();
  await new Promise((r) => setTimeout(r, 150));
  const line = document.getElementById('libListMsg');
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 200 && !/^\/\*/.test(t));
  return { ok: true, line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '(no line)', notes: Array.from(new Set(notes)).slice(0, 3) };
}, armNow);

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const { ctx, p } = await page(browser, origin);

  const start = await state(p);
  assert.deepEqual(start.hist, [A, B, C], 'three rows over two days: ' + JSON.stringify(start.hist));
  assert.equal(start.chips, 2, 'two day chips: ' + JSON.stringify(start.chips));
  assert.equal(start.line, '', 'the card says nothing before any press: ' + JSON.stringify(start.line));

  // 1. one press takes one day
  const one = await pressDay(p);
  assert.ok(one.ok, 'the first day carries a Clear this day chip: ' + JSON.stringify(one));
  const afterOne = await state(p);
  assert.deepEqual(afterOne.hist, [C], 'one press takes one day, not both: ' + JSON.stringify(afterOne.hist));
  assert.equal(afterOne.chips, 1, 'and one day chip is left: ' + JSON.stringify(afterOne.chips));
  assert.match(afterOne.notes.join(' | '), /Day removed from history/, 'and the removal is named: ' + JSON.stringify(afterOne.notes));

  // 2. a press inside the arm takes nothing, and the card says why
  const two = await pressDay(p, true);
  assert.ok(two.ok, 'the next day carries the same chip: ' + JSON.stringify(two));
  const refused = await state(p);
  assert.deepEqual(refused.hist, [C], 'the press inside the arm takes nothing: ' + JSON.stringify(refused.hist));
  assert.equal(refused.chips, 1, 'and the second day is still there: ' + JSON.stringify(refused.chips));
  assert.equal(refused.line, SAYS, 'the card says why the press did nothing: ' + JSON.stringify(refused.line));

  // 3. past the arm the same press takes the next day, and the line goes with it
  await p.waitForTimeout(1000);
  const three = await pressDay(p);
  assert.ok(three.ok, 'the day is still there to press');
  const afterWait = await state(p);
  assert.deepEqual(afterWait.hist, [], 'the press past the arm takes the next day: ' + JSON.stringify(afterWait.hist));
  assert.equal(afterWait.line, '', 'and the refusal line is cleared by the press that worked: ' + JSON.stringify(afterWait.line));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round14839: Clear this day takes one day per press and says why when it refuses - ' +
    JSON.stringify({ start: start.hist, afterOne: afterOne.hist, refused: { hist: refused.hist, line: refused.line }, afterWait: afterWait.hist }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

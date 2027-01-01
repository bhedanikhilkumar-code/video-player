// Round 14674 (w2): Fill my break fills the break - the largest total that fits, oldest first on ties.
//
// Measured on the base: with Watch later holding 7, 9, 12, 20 and 31 minute videos, the 10-minute chip queued the
// oldest 7-minute video and passed over the 9-minute one that fits, and the 20-minute chip queued 16 minutes (7+9)
// when 19 (7+12) and 20 (the 20-minute video) were reachable. The hint promises "as many ... as fit", so leaving time
// the person had is the promise broken - the message was honest, the fill was not.
//
// This guard seeds the library the feature reads (Watch later rows plus the history lengths), presses each chip on the
// real page, and compares the message with the queue that actually came out of it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');

// later is newest-first, so the oldest is the last entry
const V = [
  ['AAAAAAAAAAA', 'newest', 31],
  ['BBBBBBBBBBB', 'fourth', 20],
  ['CCCCCCCCCCC', 'third', 12],
  ['DDDDDDDDDDD', 'second', 9],
  ['EEEEEEEEE0E', 'oldest', 7],
];
const laterOf = (list) => list.map(([id, title]) => ({ id, title }));
const histOf = (list, skip) => list.filter(([id]) => !(skip || []).includes(id))
  .map(([id, title, dur], i) => ({ id, title, dur: dur * 60, ts: 1000 + i }));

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
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  async function fill({ later, hist, queue, chip }) {
    const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
    await ctx.addInitScript(({ later, hist, queue }) => { try {
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-tips-off.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: queue || [], favs: [], later: later || [], hist: hist || [] }));
    } catch (e) {} }, { later, hist, queue });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const out = await p.evaluate((chip) => {
      const chips = Array.from(document.querySelectorAll('#fillBreakChips277 button'));
      const c = chips.find((b) => (b.textContent || '').trim().indexOf(String(chip) + ' ') === 0);
      if (!c) return { missing: true, count: chips.length };
      c.click();
      document.getElementById('fillBreakGo277').click();
      const st = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
      const hist = st.hist || [];
      const durOf = (id) => { const h = hist.find((x) => x.id === id); return h && typeof h.dur === 'number' ? h.dur : null; };
      const q = (st.queue || []).map((x) => x.id);
      return {
        msg: ((document.getElementById('fillBreakMsg277') || {}).textContent || '').trim(),
        queue: q, durs: q.map(durOf),
      };
    }, chip);
    await ctx.close();
    out.sumSec = out.durs.reduce((a, b) => a + (b || 0), 0);
    return out;
  }

  // 1. the chips exist at all, so a missing row cannot pass as a clean fill
  const probe = await fill({ later: laterOf(V), hist: histOf(V), queue: [], chip: 30 });
  assert.ok(!probe.missing, 'the Fill my break chips are on the page: ' + JSON.stringify(probe));

  // 2. a 10-minute break: the 9-minute video fits and must be chosen over the oldest 7-minute one
  const ten = await fill({ later: laterOf(V), hist: histOf(V), queue: [], chip: 10 });
  assert.equal(ten.sumSec, 540, 'a 10-minute break holds the 9-minute video that fits, not the oldest 7-minute one: ' + JSON.stringify(ten));
  assert.equal(ten.msg, 'Queued 1 video (9 min)', 'the message says the real total of what it queued: ' + JSON.stringify(ten));

  // 3. a 20-minute break: 19 (7+12) and 20 (the 20-minute video) are reachable, so 16 is not enough
  const twenty = await fill({ later: laterOf(V), hist: histOf(V), queue: [], chip: 20 });
  assert.ok(twenty.sumSec >= 1140, 'a 20-minute break is filled to at least 19 minutes: ' + JSON.stringify(twenty));
  assert.equal(twenty.msg, 'Queued ' + twenty.queue.length + ' video' + (twenty.queue.length === 1 ? '' : 's')
    + ' (' + Math.round(twenty.sumSec / 60) + ' min)', 'the message equals the real queue sum: ' + JSON.stringify(twenty));

  // 4. a 30-minute break: the best the five hold is 29 minutes (20+9), not the oldest three's 28
  const thirty = await fill({ later: laterOf(V), hist: histOf(V), queue: [], chip: 30 });
  assert.equal(thirty.sumSec, 1740, 'a 30-minute break takes the best 29 minutes it holds: ' + JSON.stringify(thirty));
  assert.equal(thirty.msg, 'Queued 2 videos (29 min)', 'the message says the real total: ' + JSON.stringify(thirty));

  // 5. a row with no known length stays out, and is never counted
  const unknown = await fill({ later: laterOf(V), hist: histOf(V, ['BBBBBBBBBBB']), queue: [], chip: 30 });
  assert.ok(!unknown.queue.includes('BBBBBBBBBBB'), 'the row with no known length is not queued: ' + JSON.stringify(unknown));
  assert.equal(unknown.msg, 'Queued 3 videos (28 min)', 'the message counts only what it queued: ' + JSON.stringify(unknown));

  // 6. a queue that already holds something is added to, never replaced
  const prefilled = await fill({ later: laterOf(V), hist: histOf(V), queue: [{ id: 'ZZZZZZZZZZZ', title: 'already queued' }], chip: 30 });
  assert.equal(prefilled.queue[0], 'ZZZZZZZZZZZ', 'the video already in the queue is still first: ' + JSON.stringify(prefilled));
  assert.equal(prefilled.sumSec, 1740, 'the fill adds the best 29 minutes to the queue: ' + JSON.stringify(prefilled));

  await browser.close(); srv.close();
  console.log('round14674: Fill my break fills the break and says the real total -',
    JSON.stringify({ ten, twenty, thirty, unknown, prefilled }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

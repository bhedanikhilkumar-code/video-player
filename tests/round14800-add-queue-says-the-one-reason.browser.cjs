// Round 14800 (w2): Add the queue to this playlist says the one reason it added nothing.
//
// Measured on the base: with the queue's three videos already in the playlist, the chip said "Nothing new to add. The
// queue is empty, or those videos are already in this playlist, or it is full at 50." - three reasons in one sentence,
// when the chip knows which one it is. A person who pressed it on a full playlist was told their queue might be empty.
//
// This guard runs the three cases apart - everything already in the playlist, an empty queue, a full playlist - and
// asks for the right sentence each time, and that nothing is added.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB', C = 'CCCCCCCCCCC';
const ALREADY = 'Those videos are already in this playlist.';
const EMPTY = 'The queue is empty.';
const FULL = 'This playlist is full at 50.';
const OLD = 'Nothing new to add. The queue is empty, or those videos are already in this playlist, or it is full at 50.';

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

async function page(browser, origin, queue, items) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((seed) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: seed.queue.map((id) => ({ id: id, title: id })), favs: [], later: [], hist: [],
    }));
    if (!localStorage.getItem('vp-playlists.v1')) localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mine', items: seed.items.map((id) => ({ id: id, title: id })) },
    ]));
  } catch (e) {} }, { queue, items });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(800);
  // the playlists card paints after the library does: wait for the chip itself, or the press lands on a card that is
  // about to be replaced and the line it wrote is overwritten by the card's own idle sentence
  await p.waitForFunction(() => !!document.querySelector('button.pl-more-btn'), null, { timeout: 20000 });
  await p.waitForTimeout(200);
  return { ctx, p };
}

// the card keeps more than one line (#plMsg for the card, a per-playlist line for the row), so the guard reads every
// message line on the page and asks that the right sentence is among them - not that one particular element holds it
const read = (p) => p.evaluate(() => {
  let pls = [];
  try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (e) {}
  if (!Array.isArray(pls)) pls = pls.playlists || [];
  const lines = [];
  document.querySelectorAll('[id*=Msg], [id*=msg]').forEach((el) => {
    const t = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (t && t.length < 200) lines.push({ id: el.id || el.className, text: t });
  });
  return {
    items: (pls[0] && pls[0].items ? pls[0].items : []).map((x) => x.id),
    lines,
  };
});
// The chip must be the one inside the playlist's own row, and it must be on screen: a first-match search over the whole
// document pressed something else in the first draft of this guard, and the line stayed idle while the probe with the
// same press worked.
// The chip lives inside the playlist row's More menu (button.pl-more-btn opens .pl-more), so a press that does not open
// it first lands on a hidden copy and changes nothing - measured: the only matching chip on the page was
// {"visible":false} until the menu was opened.
// the card repaints its line on its own schedule, so the guard waits for the sentence rather than sampling once
const waitLine = async (p, want) => {
  try {
    await p.waitForFunction((t) => {
      const el = document.getElementById('plMsg');
      return !!el && (el.textContent || '').replace(/\s+/g, ' ').trim() === t;
    }, want, { timeout: 4000 });
    return want;
  } catch (e) {
    const got = await p.evaluate(() => { const el = document.getElementById('plMsg'); return el ? (el.textContent || '').replace(/\s+/g, ' ').trim() : '(no line)'; });
    return got;
  }
};
// One evaluate for the whole press: open the More menu, click the chip and read the line in the same tick. The card
// closes that menu on its own clock, so anything that crosses a round trip can find it shut - and a hidden copy of the
// chip is a different element that does nothing.
const press = (p) => p.evaluate(() => {
  const onScreen = (x) => { const r = x.getBoundingClientRect(); const cs = getComputedStyle(x); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const findChip = () => Array.from(document.querySelectorAll('button')).find((x) => /add the queue/i.test((x.getAttribute('aria-label') || x.textContent || '')) && onScreen(x));
  let chip = findChip();
  if (!chip) {
    const more = document.querySelector('button.pl-more-btn');
    if (!more) return { ok: false, why: '(no More chip)' };
    more.click();
    chip = findChip();
  }
  if (!chip) return { ok: false, why: '(no on-screen chip after opening the menu)' };
  const r = chip.getBoundingClientRect();
  if (!(r.width > 0 && r.height > 0)) return { ok: false, why: '(chip has no box at the click)' };
  chip.click();
  const line = document.getElementById('plMsg');
  return { ok: true, box: [Math.round(r.width), Math.round(r.height)], line: line ? (line.textContent || '').replace(/\s+/g, ' ').trim() : '(no line)' };
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const seen = {};

  // 1. everything already there
  let { ctx, p } = await page(browser, origin, [A, B], [C, A, B]);
  const p1 = await press(p);
  assert.ok(p1.ok, 'the playlist row carries the add-queue chip: ' + JSON.stringify(p1));
  const saidAlready = await waitLine(p, ALREADY);
  seen.already = saidAlready;
  assert.equal(saidAlready, ALREADY, 'everything already there says so, and only so: ' + JSON.stringify({ said: saidAlready, press: p1 }));
  let st = await read(p);
  assert.deepEqual(st.items, [C, A, B], 'and nothing is added: ' + JSON.stringify(st.items));
  await ctx.close();

  // 2. an empty queue
  ({ ctx, p } = await page(browser, origin, [], [C]));
  const p2 = await press(p);
  assert.ok(p2.ok, 'the chip is there with an empty queue: ' + JSON.stringify(p2));
  const saidEmpty = await waitLine(p, EMPTY);
  seen.empty = saidEmpty;
  assert.equal(saidEmpty, EMPTY, 'an empty queue says the queue is empty: ' + JSON.stringify({ said: saidEmpty, press: p2 }));
  st = await read(p);
  assert.deepEqual(st.items, [C], 'and nothing is added: ' + JSON.stringify(st.items));
  await ctx.close();

  // 3. a full playlist
  const full = Array.from({ length: 50 }, (_, i) => 'Z' + String(i).padStart(10, '0'));
  ({ ctx, p } = await page(browser, origin, [A], full));
  const p3 = await press(p);
  assert.ok(p3.ok, 'the chip is there on a full playlist: ' + JSON.stringify(p3));
  const saidFull = await waitLine(p, FULL);
  seen.full = saidFull;
  assert.equal(saidFull, FULL, 'a full playlist says it is full: ' + JSON.stringify({ said: saidFull, press: p3 }));
  st = await read(p);
  assert.equal(st.items.length, 50, 'and it stays at 50: ' + JSON.stringify(st.items.length));
  assert.ok(!st.items.includes(A), 'and the queue video was not added: ' + JSON.stringify(st.items.includes(A)));
  await ctx.close();

  await browser.close(); srv.close();
  console.log('round14800: the add-queue chip says the one reason it added nothing - ' + JSON.stringify(seen));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

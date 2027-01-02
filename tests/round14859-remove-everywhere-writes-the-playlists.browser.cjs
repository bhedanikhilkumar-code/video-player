// Round 14859 (w2): Remove everywhere writes the playlists too, and a refused playlist save is named.
//
// Measured on the base: a video in Favourites, Watch later, the queue, Recently watched, the playlist "Mine" and the
// archive shelf - the dead-check row named all six - and "Remove everywhere" took it out of five stores while the
// playlist kept it, under a note that said "Removed everywhere". The playlist rows are spliced in memory and the chip
// writes only the library's own lists; the playlist store is another module's write.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = 'AAAAAAAAAAA', B = 'BBBBBBBBBBB';
const EVERYWHERE = 'Removed everywhere';
const REFUSED = 'Removed everywhere except the playlists - the browser refused that save.';
// Round 17082 (w11): the app's undo notes carry a hint after the sentence (16530), which also takes the sentence's own
// full stop, so a note is checked as a phrase inside a note with its trailing period dropped - not as the whole note.
const saysOneOf = (notes, phrase) => { const p = String(phrase).replace(/\.$/, ''); return (notes || []).some((n) => String(n).indexOf(p) >= 0); };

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

async function page(browser, origin, refusePlaylists) {
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript((seed) => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    const A = seed.A, B = seed.B;
    // the seed is written once: an init script runs on every navigation, so an unguarded seed rewrites the store
    if (!localStorage.getItem('vp-library.v1')) localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: A, title: 'A' }],
      favs: [{ id: A, title: 'A' }, { id: B, title: 'B' }],
      later: [{ id: A, title: 'A' }],
      hist: [{ id: A, title: 'A', ts: Date.now() - 1000, t: 10, dur: 600, done: true }],
    }));
    if (!localStorage.getItem('vp-playlists.v1')) localStorage.setItem('vp-playlists.v1', JSON.stringify([
      { name: 'Mine', items: [{ id: A, title: 'A' }, { id: B, title: 'B' }] },
    ]));
    if (!localStorage.getItem('vp-archive388.v1')) localStorage.setItem('vp-archive388.v1', JSON.stringify([{ id: A, title: 'A', ts: Date.now() - 5000 }]));
    if (seed.refuse) {
      // the device refuses the playlist write, and only that one
      const set = Storage.prototype.setItem;
      Storage.prototype.setItem = function (k, v) {
        if (k === 'vp-playlists.v1') { const e = new Error('QuotaExceededError'); e.name = 'QuotaExceededError'; throw e; }
        return set.apply(this, arguments);
      };
    }
  } catch (e) {} }, { A, B, refuse: refusePlaylists });
  await ctx.route('**youtube.com/oembed**', (r) => {
    const u = decodeURIComponent(r.request().url());
    if (u.includes(A)) return r.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not found"}' });
    return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ title: 'ok' }) });
  });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube-nocookie.com/**', dead);
  await ctx.route('**googlevideo.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  return { ctx, p };
}

const where = (p) => p.evaluate((A) => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  let pls = [];
  try { pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]'); } catch (e) {}
  if (!Array.isArray(pls)) pls = pls.playlists || [];
  let arch = [];
  try { arch = JSON.parse(localStorage.getItem('vp-archive388.v1') || '[]'); } catch (e) {}
  if (!Array.isArray(arch)) arch = [];
  const notes = Array.from(document.querySelectorAll('[class*=toast],[id*=toast]')).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim()).filter((t) => t && t.length < 220 && !/^\/\*/.test(t));
  const inList = (arr) => (arr || []).some((x) => (x && (x.id || x)) === A);
  return {
    favs: inList(lib.favs), later: inList(lib.later), queue: inList(lib.queue), hist: inList(lib.hist),
    playlists: pls.some((x) => inList(x.items)), archive: inList(arch),
    notes: Array.from(new Set(notes)).slice(0, 3),
  };
}, A);

const runCheckAndPress = (p) => p.evaluate(async () => {
  const btn = document.getElementById('deadChkBtn328');
  if (!btn) return '(no check chip)';
  btn.click();
  for (let i = 0; i < 80; i++) {
    const box = document.getElementById('deadChkBox328');
    if (box && !box.hidden && box.querySelectorAll('li.lib-item').length) break;
    await new Promise((r) => setTimeout(r, 100));
  }
  const box = document.getElementById('deadChkBox328');
  const row = box && box.querySelector('li.lib-item');
  const chip = row && Array.from(row.querySelectorAll('button')).find((x) => /everywhere/i.test(x.textContent || ''));
  if (!chip) return '(no everywhere chip)';
  const named = (row.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 120);
  chip.click();
  await new Promise((r) => setTimeout(r, 400));
  return 'pressed: ' + named;
});

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });

  // 1. every store loses the video, and the note claims no more than that
  let { ctx, p } = await page(browser, origin, false);
  const start = await where(p);
  assert.deepEqual(start, { favs: true, later: true, queue: true, hist: true, playlists: true, archive: true, notes: [] },
    'the video is in all six places before the press: ' + JSON.stringify(start));
  const pressed = await runCheckAndPress(p);
  assert.match(String(pressed), /^pressed: A/, 'the dead-check row names the video and the press lands: ' + pressed);
  const after = await where(p);
  assert.deepEqual({ favs: after.favs, later: after.later, queue: after.queue, hist: after.hist, playlists: after.playlists, archive: after.archive },
    { favs: false, later: false, queue: false, hist: false, playlists: false, archive: false },
    'every store, the playlists included, loses the video: ' + JSON.stringify(after));
  /* Round 17082 (w11): this read the note list with Array.includes, an exact match on a whole note. Round 16530 gave the
     undo note its hint, so the note is now "Removed everywhere - press Alt+Z to undo." and the exact match stopped finding
     it - the guard failed on the base for every lane's sample while the app was saying exactly what happened. The note is
     read as a phrase inside a note now, which is what the sentence was always meant to check. */
  assert.ok(saysOneOf(after.notes, EVERYWHERE), 'and the note says exactly what happened: ' + JSON.stringify(after.notes));
  await ctx.close();

  // 2. a refused playlist write is named, and the playlist keeps the row so screen and store agree
  ({ ctx, p } = await page(browser, origin, true));
  const pressed2 = await runCheckAndPress(p);
  assert.match(String(pressed2), /^pressed: A/, 'the press lands on the refused-write page too: ' + pressed2);
  const refused = await where(p);
  assert.equal(refused.playlists, true, 'the refused playlist save leaves the row in the playlist: ' + JSON.stringify(refused));
  assert.ok(saysOneOf(refused.notes, REFUSED), 'and the note names what was left behind: ' + JSON.stringify(refused.notes));
  assert.equal(refused.favs, false, 'the other lists still lost it: ' + JSON.stringify(refused));
  await ctx.close();

  await browser.close(); srv.close();
  console.log('round14859: Remove everywhere writes the playlists too - ' + JSON.stringify({ after: { favs: after.favs, later: after.later, queue: after.queue, hist: after.hist, playlists: after.playlists, archive: after.archive, note: after.notes }, refused: { playlists: refused.playlists, note: refused.notes } }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

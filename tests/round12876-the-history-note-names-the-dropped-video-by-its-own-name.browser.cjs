// Round 12876 (worker 5, toast ordering): the history-full note named the dropped video by a title the app does not show.
//
// History is the one list whose size the person chooses, so a drop is certain there and the note is the only record of it.
// It built the name from the stored title, so a video the person renamed was announced by a name the app shows nowhere -
// while the favourites row for that same video, on the same screen, read the name they gave it. The note now asks
// customName480 first, the way every other place that names a video already does.
//
// The guard seeds the state the app itself writes (history at its default cap of 20, the oldest row renamed, a favourites
// row for the same video), loads a video through the app's own Load video button, waits for the note to show, and then holds
// both ends of the disagreement: the note carries the custom name and not the stored one, and the row carries the custom name.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CUSTOM = 'Holiday clip';
const STORED = 'Old Title';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await ctx.addInitScript(([custom, stored]) => { if (location.hostname !== '127.0.0.1') return;
    const RENAMED = 'ccccccccccc';
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true, customNames480: { [RENAMED]: custom } }));
    // history exactly at the cap the app defaults to, with the oldest row the renamed one, and a favourites row for it
    const hist = [];
    for (let i = 0; i < 20; i++) hist.push({ id: 'h' + String(i).padStart(10, '0'), title: 'Filler ' + i, ts: Date.now() - i * 60000 });
    hist[19] = { id: RENAMED, title: stored, ts: Date.now() - 19 * 60000 };
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [{ id: RENAMED, title: stored, dur: 60 }], later: [], hist: hist }));
  }, [CUSTOM, STORED]);
  const p = await ctx.newPage(); p.setDefaultTimeout(25000);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1500);
    const before = await p.evaluate(() => ({ hist: (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').hist || []).length }));
    assert.equal(before.hist, 20, 'history starts at the cap, which is the state the note answers (got ' + before.hist + ')');

    // the app's own path: type a link, press Load video, and the drop happens inside that load
    await p.evaluate(() => { const li = document.getElementById('linkInput'); li.value = 'https://youtu.be/dQw4w9WgXcQ'; li.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('loadBtn').click(); });
    // Round 15528 (w5): the words were read one call after the wait that found them, and a repeat of the same sentence
    // clears the line and writes it back a frame later (rounds 11100 and 11202), so the read landed in the cleared frame
    // and the guard reported an empty note over a note that was on screen for its full time. The wait now hands back the
    // words it matched, read in the same call, so there is no frame between finding the line and reading it.
    const note = await p.waitForFunction(() => {
      const t = document.getElementById('vpToast');
      const s = t ? (t.textContent || '').trim() : '';
      return /History is full/.test(s) ? s : false;
    }, null, { timeout: 20000 }).then((h) => h.jsonValue());

    // and the row for that same video, so both names are on one page
    await p.evaluate(() => { if (window.vpExpandSection) window.vpExpandSection('library'); });
    await p.waitForTimeout(900);
    const row = await p.evaluate((custom) => [...document.querySelectorAll('body *')]
      .some((e) => e.children.length === 0 && e.textContent.trim() === custom), CUSTOM);

    console.log('  note: ' + note.trim());
    console.log('  the row for the same video carries the custom name: ' + row);
    assert.ok(note.includes(CUSTOM), 'the note names the dropped video by the name the app shows (' + note.trim() + ')');
    assert.ok(!note.includes(STORED), 'and not by the stored title the app no longer shows (' + note.trim() + ')');
    assert.equal(row, true, 'the row for that video carries the custom name, which is what makes the note disagree');
    console.log('ok: the history note names the dropped video the way the app names it everywhere else');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

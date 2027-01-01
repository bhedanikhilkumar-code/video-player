// Round 15204 (w2): a playlist saved from a day keeps one row per video.
//
// Measured on the base: a day whose history held the same video twice and one other video saved a playlist with three
// rows - the same video twice - and the card said "Videos (3)" over two videos, while Add to queue, Add to playlist and
// Merge playlists all refuse a video the list already has.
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
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    if (!localStorage.getItem('vp-library.v1')) {
      const d = new Date();
      const t10 = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 10, 0, 0).getTime();
      localStorage.setItem('vp-library.v1', JSON.stringify({ favs: [], later: [], queue: [], hist: [
        { id: 'DUXAAAAAAAA', title: 'Same video', ts: t10, t: 600, dur: 600, done: true },
        { id: 'DUXAAAAAAAA', title: 'Same video', ts: t10 + 600e3, t: 600, dur: 600, done: true },
        { id: 'OTHBBBBBBBB', title: 'Other video', ts: t10 + 1200e3, t: 600, dur: 600, done: true } ] }));
    }
  } catch (e) {} });
  const dead = (r) => r.abort('failed');
  await ctx.route('**youtube.com/**', dead);
  await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1800);
  await p.evaluate(() => { const b = document.getElementById('lhHist'); if (b) b.click(); });
  await p.waitForTimeout(900);

  const clicked = await p.evaluate(() => {
    const b = Array.from(document.querySelectorAll('#histList button')).find(x => /Save day as playlist/i.test(x.getAttribute('aria-label') || '') || /Save day as playlist/i.test(x.textContent || ''));
    if (!b) return 'no chip';
    b.click(); return 'clicked';
  });
  assert.equal(clicked, 'clicked', 'the day carries its Save as playlist chip: ' + clicked);
  await p.waitForTimeout(1400);

  const after = await p.evaluate(() => {
    const pls = JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]');
    const chips = Array.from(document.querySelectorAll('.plv-chip')).map(c => (c.textContent || '').trim());
    // Round 17593 (w17): the chip's picture is an SVG icon in a .vp-ic holder now, not an emoji character in the text
    // (the icon pass moves every emoji out of the text node), so the count is what the text says and the icon is checked
    // where it now lives.
    const chipIcons = Array.from(document.querySelectorAll('.plv-chip')).map(c => !!c.querySelector('.vp-ic svg'));
    const t = document.querySelector('[class*=toast-text]');
    return { pls: (pls || []).map(x => ({ name: x.name, ids: (x.items || []).map(i => i.id) })), chips, chipIcons,
      note: t ? (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70) : null };
  });
  assert.equal(after.pls.length, 1, 'one playlist was saved: ' + JSON.stringify(after));
  assert.deepEqual(after.pls[0].ids, ['DUXAAAAAAAA', 'OTHBBBBBBBB'], 'the same video is kept once, in its place: ' + JSON.stringify(after.pls[0].ids));
  assert.deepEqual(after.chips, ['Videos (2)'], 'and the card counts two videos: ' + JSON.stringify(after.chips));
  assert.deepEqual(after.chipIcons, [true], 'and the chip still carries its picture, as an icon: ' + JSON.stringify(after.chipIcons));
  assert.match(String(after.note), /\(2\)/, 'and the note counts two: ' + JSON.stringify(after.note));

  await ctx.close(); await browser.close(); srv.close();
  console.log('round15204: a saved playlist keeps one row per video - ' + JSON.stringify({ ids: after.pls[0].ids, chip: after.chips[0], note: after.note }));
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 900)); process.exit(1); });

// Round 17691 (w5): a mixed list says how many files it left out, even when another note is already on the line.
//
// The app's own words for the skipped part of a list (vpOpenFiles, round 8642): "it refuses it in the drop zone's own
// words, and says how many it left out of a mixed list (5578)". Measured on the base: a mixed list (notes.txt +
// film.mkv) through the same door opens the film and says nothing about the text file it skipped, because that line is
// a plain note and a plain note gives up the line to whatever is already showing - so what a person reads is either
// nothing or, when the queue's own failure note wins the line, "That file cannot be played here.", which reads as if
// nothing opened at all.
//
// This guard holds the line with a note of its own first, then opens the mixed list: the count must still be said, and
// the film must be the row that is open. A single unplayable file keeps the single-file sentence it always had.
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
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.mp4' ? 'video/mp4' : 'text/plain; charset=utf-8');
        r.end(fs.readFileSync(f));
      } catch (e) { r.statusCode = 500; r.end('err'); }
    });
    s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s));
  });
}

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 }, serviceWorkers: 'block' });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    localStorage.setItem('vp-lowfx.v1', '1');
  } catch (e) {} });
  const p = await ctx.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(String(e).slice(0, 120)));
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);

  const notes = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return (t && t.classList.contains('show')) ? (t.textContent || '').trim() : '';
  });
  const waitForNote = async (needle, ms) => {
    const until = Date.now() + ms;
    let last = '';
    while (Date.now() < until) {
      last = await notes();
      if (last.indexOf(needle) >= 0) return last;
      await p.waitForTimeout(200);
    }
    return last;
  };

  const mixed = await p.evaluate(async () => {
    const mk = async (url, name, type) => { const r = await fetch(url); return new File([await r.blob()], name, { type }); };
    const txt = await mk('/tests/fixtures/notes.txt', 'notes.txt', 'text/plain');
    const mp4 = await mk('/tests/fixtures/device-1s.mp4', 'film.mkv', 'video/x-matroska');
    // the line is taken by another note, the way the low-end tip or a failure note takes it on a real pick
    if (window.toast) window.toast('Another note is on the line.', 8000);
    const kept = [window.__vpFilePlayable5577(txt), window.__vpFilePlayable5577(mp4)];
    const opened = window.vpOpenFiles ? window.vpOpenFiles([txt, mp4]) : 'no-door';
    return { kept, opened };
  });
  assert.deepEqual(mixed.kept, [false, true], 'the door knows the text file cannot play and the film can');
  assert.equal(mixed.opened, true, 'the mixed list opens the file that can play');

  const said = await waitForNote('Skipped files that cannot be played here: 1', 5000);
  assert.ok(said.indexOf('Skipped files that cannot be played here: 1') >= 0,
    'a mixed list says it skipped one file even when another note holds the line: got "' + said + '"');

  const rows = await p.evaluate(() => [].slice.call(document.querySelectorAll('#lpQueue button.chip')).map((x) => (x.textContent || '').trim()));
  assert.ok(rows.some((r) => r.indexOf('film.mkv') >= 0), 'the film that can play is the row that opened: ' + JSON.stringify(rows.slice(0, 3)));

  // the single unplayable file keeps the sentence it always had
  const alone = await p.evaluate(async () => {
    const r = await fetch('/tests/fixtures/notes.txt');
    const txt = new File([await r.blob()], 'notes.txt', { type: 'text/plain' });
    return window.vpOpenFiles ? window.vpOpenFiles([txt]) : 'no-door';
  });
  assert.equal(alone, false, 'a list with nothing playable in it is refused');
  const aloneNote = await waitForNote('That file cannot be played here.', 4000);
  assert.ok(aloneNote.indexOf('That file cannot be played here.') >= 0,
    'a single unplayable file still gets its own sentence: got "' + aloneNote + '"');

  assert.deepEqual(errs, [], 'the page threw nothing: ' + errs.join(' | '));
  await b.close(); srv.close();
  console.log('PASS a mixed list opens what it can and says what it skipped, even with another note on the line');
})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });

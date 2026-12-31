// Round 14715 (w9-notes): an Undo says what it did, and the line it leaves does not keep describing the thing undone.
//
// Measured before this round on the Note and Lyrics cards: Clear, then Undo, and the toast still read "Note cleared" /
// "Lyrics cleared" over words that were back on the screen and back in the store. The helper hid the note and removed the
// Undo chip, then only printed a done sentence when the surface passed one - and neither card passed one.
//
// The fix is in two parts: the helper may not leave the old sentence standing for a surface that names no done message,
// and the two cards now name theirs. This guard asserts both, so a fix that only clears the line (and so confirms nothing)
// fails here as surely as one that only adds the words.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
/* Kit (downloader, from main 2027-01-01): this guard named another lane's playwright path
   (/tmp/vbr-fast/node_modules/playwright), so on any box that did not have that directory it died at require with
   "Cannot find module '/tmp/vbr-fast/node_modules/playwright'" before a single assertion ran. Measured on a rebuilt box at
   2026-01-01 00:36 IST: EXIT 1 and no assertion printed - and the gate refuses a guard that could not run, so a landing was
   blocked by a directory that was never this lane's. The guard now asks its own tree first, then the env var, and when there
   is no browser library at all it says so and exits 2 (skipped): a missing library is the box, and a skip is not a pass. */
function vpChromiumKit() {
  var paths = ['playwright', process.env.VP_PLAYWRIGHT], tried = [];
  for (var i = 0; i < paths.length; i++) {
    var p = paths[i];
    if (!p || tried.indexOf(p) >= 0) continue;
    tried.push(p);
    try { return require(p).chromium; } catch (e) {}
  }
  console.log('SKIPPED: no playwright on this box (tried ' + tried.join(', ') + ') - a missing browser library is the box, not the round');
  process.exit(2);
}
const chromium = vpChromiumKit();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 1280, height: 1000 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(30000);
  const errors = []; p.on('pageerror', (e) => errors.push(String(e)));
  await p.route('**youtube-nocookie.com/embed/**', (r) => r.fulfill({
    status: 200, contentType: 'text/html',
    body: '<script>parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
      + 'parent.postMessage(JSON.stringify({event:"infoDelivery",info:{currentTime:10,duration:100}}),"*");</script>'
  }));
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
    localStorage.setItem('vp-notes.v1', JSON.stringify({ dQw4w9WgXcQ: 'a note a person wrote' }));
    localStorage.setItem('vp-lyrics.v1', JSON.stringify({ dQw4w9WgXcQ: 'a lyric line a person pasted' }));
  });
  await p.goto(origin + '/?cb=w9undo14715' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForFunction(() => { const n = document.getElementById('noteBox'), l = document.getElementById('lyricsBox'); return n && l && !n.disabled && !l.disabled; }, null, { timeout: 20000 });
  await p.waitForTimeout(1200);

  const read = () => p.evaluate(() => {
    const t = document.getElementById('vpToast');
    return {
      toast: t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : '',
      undo: !!(t && t.querySelector('.vp-undo')),
      note: (document.getElementById('noteBox') || {}).value || '',
      lyrics: (document.getElementById('lyricsBox') || {}).value || '',
      notes: localStorage.getItem('vp-notes.v1') || '',
      lyricStore: localStorage.getItem('vp-lyrics.v1') || ''
    };
  });
  const undo = async () => {
    await p.evaluate(() => { const t = document.getElementById('vpToast'); const b = t && t.querySelector('.vp-undo'); if (b) b.click(); });
    await p.waitForTimeout(1200);
  };

  // ---- the Note card
  await p.click('#noteClearBtn');
  await p.waitForTimeout(1200);
  let s = await read();
  assert.match(s.toast, /Note cleared/, 'a clear that landed is announced: ' + s.toast);
  assert.equal(s.undo, true, 'and offers its Undo');
  await undo();
  s = await read();
  assert.equal(s.note, 'a note a person wrote', 'the Undo puts the note back on the screen: ' + JSON.stringify(s.note));
  assert.match(s.notes, /a note a person wrote/, 'and back in the store: ' + s.notes);
  assert.doesNotMatch(s.toast, /Note cleared/, 'the line no longer says it was cleared: ' + s.toast);
  assert.match(s.toast, /Note restored/, 'it says what the Undo did: ' + s.toast);
  assert.equal(s.undo, false, 'and no Undo is left to press again');
  const noteRow = 'note: clear -> undo -> "' + s.toast + '", box and store hold the note, no Undo left';

  // ---- the Lyrics card, the same two sentences
  await p.click('#lyricsClearBtn');
  await p.waitForTimeout(1200);
  s = await read();
  assert.match(s.toast, /Lyrics cleared/, 'a clear that landed is announced: ' + s.toast);
  assert.equal(s.undo, true, 'and offers its Undo');
  await undo();
  s = await read();
  assert.equal(s.lyrics, 'a lyric line a person pasted', 'the Undo puts the lyrics back on the screen: ' + JSON.stringify(s.lyrics));
  assert.match(s.lyricStore, /a lyric line a person pasted/, 'and back in the store: ' + s.lyricStore);
  assert.doesNotMatch(s.toast, /Lyrics cleared/, 'the line no longer says it was cleared: ' + s.toast);
  assert.match(s.toast, /Lyrics restored/, 'it says what the Undo did: ' + s.toast);
  assert.equal(s.undo, false, 'and no Undo is left to press again');
  const lyrRow = 'lyrics: clear -> undo -> "' + s.toast + '", box and store hold the words, no Undo left';

  assert.deepEqual(errors, []);
  console.log('PASS an Undo says what it did\n  ' + noteRow + '\n  ' + lyrRow);
  await br.close();
  srv.close();
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });

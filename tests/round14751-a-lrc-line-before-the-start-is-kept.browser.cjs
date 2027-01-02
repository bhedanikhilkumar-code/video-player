// Round 14751 (w9-notes): a line the .lrc offset pushes before the start is kept at the start, not dropped in silence.
//
// Measured on the base with a real 12 s file and [offset:2000]: the file holds three timestamped lines (0:00, 0:03, 0:09)
// and the loader said "Subtitles loaded: seam-off.lrc (2 lines)" - the 0:00 line had been thrown away because the offset
// moved it to -2 s, and nothing said so. The row beside this one already names its own cut ("Only the first 6000 subtitle
// lines were loaded."), so a line lost in silence is out of line with the app's own habit.
//
// The fix keeps such a line at the start. This guard asserts the count and the line itself, so a fix that only relabels
// the count fails here as surely as one that keeps dropping the line.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
// A rebuilt box carries no /tmp/vbr-fast and no VP_PLAYWRIGHT, and a guard that hardcodes another lane's path dies on
// require there - the landing then stops on "guard could not run", which is not a red about the app at all. So the guard
// asks for its own playwright by name first, then the one this lane points at, and a box that has neither is a SKIP
// (exit 2), not a failure.
const playwright = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) {
    try { return require(t); } catch (e) {}
  }
  console.error('SKIP: playwright is not resolvable here - require("playwright") failed and VP_PLAYWRIGHT is unset or broken. Not a red.');
  process.exit(2);
})();
const { chromium } = playwright;
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');

const LRC = '[offset:2000]\n[00:00.00]CUE ONE\n[00:03.00]CUE TWO\n[00:09.00]CUE FOUR\n';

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
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: [] }));
  });
  await p.goto(origin + '/?cb=w9lrc14751' + Date.now(), { waitUntil: 'domcontentloaded', timeout: 60000 });
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { try { window.vpExpandSection('library'); } catch (e) {} });
  await p.waitForTimeout(500);

  // a real 12 s file, made in the page so the test carries no binary fixture
  await p.evaluate(() => {
    const sr = 8000, secs = 12, buf = new ArrayBuffer(44 + sr * secs * 2), dv = new DataView(buf);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); dv.setUint32(4, 36 + sr * secs * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr * 2, true); dv.setUint16(32, 2, true); dv.setUint16(34, 16, true);
    w(36, 'data'); dv.setUint32(40, sr * secs * 2, true);
    window.__wav14751 = new File([buf], 'seam12s.wav', { type: 'audio/wav' });
  });
  await p.locator('#lpFile').setInputFiles({ name: 'seam12s.wav', mimeType: 'audio/wav', buffer: Buffer.from(await p.evaluate(async () => Array.from(new Uint8Array(await window.__wav14751.arrayBuffer())))) });
  await p.waitForTimeout(1200);
  await p.locator('#lpSubFile').setInputFiles({ name: 'seam-off.lrc', mimeType: 'text/plain', buffer: Buffer.from(LRC) });
  await p.waitForTimeout(1500);

  const msg = await p.evaluate(() => (document.getElementById('lpSubMsg') || {}).textContent || '');
  assert.match(msg, /\(3 lines\)/, 'all three lines of the file are loaded: ' + msg);
  assert.doesNotMatch(msg, /\(2 lines\)/, 'the line before the start is not dropped: ' + msg);

  const tracks = () => p.evaluate(() => {
    const v = document.querySelector('#lpVideo');
    return (v.textTracks ? Array.from(v.textTracks) : []).map((t) => ({ mode: t.mode, cues: t.cues ? t.cues.length : null, active: t.activeCues ? Array.from(t.activeCues).map((c) => c.text) : [] }));
  });
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.pause(); v.currentTime = 0; });
  await p.waitForTimeout(700);
  let t = await tracks();
  assert.equal(t[0].cues, 3, 'the track carries three cues: ' + JSON.stringify(t));
  assert.deepEqual(t[0].active, ['CUE ONE'], 'the line that belongs at the start is there at 0 s: ' + JSON.stringify(t));
  await p.evaluate(() => { document.querySelector('#lpVideo').currentTime = 4; });
  await p.waitForTimeout(600);
  t = await tracks();
  assert.deepEqual(t[0].active, ['CUE TWO'], 'and the offset still moves the next line: ' + JSON.stringify(t));

  assert.deepEqual(errors, []);
  console.log('PASS a .lrc line the offset moves before the start is kept at the start\n  "'
    + msg.trim() + '", CUE ONE active at 0 s, CUE TWO at 4 s');
  await br.close();
  srv.close();
})().catch((e) => { console.error('FAIL', e && e.stack || e); process.exit(1); });

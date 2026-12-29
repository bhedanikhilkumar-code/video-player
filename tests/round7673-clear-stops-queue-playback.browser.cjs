// Run: node tests/round7673-clear-stops-queue-playback.browser.cjs
// Round 7673: the media queue started playback and then, on Clear, kept it running while the card said nothing was
// playing and its Stop button went disabled. The card now ends the playback it started, says so, and leaves alone a
// link it did not start.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
// a short silent WAV so the local player really plays something
function wav(seconds) {
  const rate = 8000, n = Math.floor(rate * seconds);
  const b = Buffer.alloc(44 + n);
  b.write('RIFF', 0); b.writeUInt32LE(36 + n, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28); b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34); b.write('data', 36); b.writeUInt32LE(n, 40);
  for (let i = 0; i < n; i++) b[44 + i] = 128;
  return b;
}
(async () => {
  const tone = wav(6);
  const srv = http.createServer((q, r) => {
    const u = new URL(q.url, 'http://local').pathname;
    if (u === '/tone.wav') { r.setHeader('Content-Type', 'audio/wav'); r.setHeader('Accept-Ranges', 'bytes'); r.end(tone); return; }
    try { const f = path.join(root, u.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise(res => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const errors = [];
  try {
    const ctx = await browser.newContext({ serviceWorkers: 'block' });
    await ctx.route('**/*', r => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(e.message));
    await p.goto(origin + '/?cb=clr', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=clr2', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    // a local file first, so the link player is ready (the card says so itself)
    const playing = async () => p.evaluate(() => { const v = document.getElementById('lpVideo'); return v ? !v.paused : false; });
    // 1) queue-owned playback stops on Clear
    const started = await p.evaluate(async base => {
      window.__vpMediaQueue349.replace([{ url: base + '/tone.wav', name: 'tone.wav' }]);
      const btn = document.querySelector('#mediaLinkQueueRows347 button');
      if (!btn) return 'no row button';
      btn.click();
      for (let i = 0; i < 40; i++) { const v = document.getElementById('lpVideo'); if (v && !v.paused) return 'playing'; await new Promise(r => setTimeout(r, 100)); }
      return 'did not start';
    }, origin);
    assert.equal(started, 'playing', 'the queue started the link: ' + started);
    await p.evaluate(() => document.getElementById('mediaQueueClear347').click());
    await p.waitForTimeout(300);
    const afterClear = await p.evaluate(() => ({
      paused: (() => { const v = document.getElementById('lpVideo'); return v ? v.paused : null; })(),
      msg: (document.getElementById('mediaQueueMsg347') || {}).textContent || '',
      rows: document.querySelectorAll('#mediaLinkQueueRows347 li').length,
      stopDisabled: (document.getElementById('mediaQueueStop347') || {}).disabled
    }));
    assert.equal(afterClear.rows, 0, 'the queue is empty after Clear');
    assert.equal(afterClear.paused, true, 'the playback the queue started has stopped');
    assert.match(afterClear.msg, /Media queue cleared\. Queue playback stopped\./, 'the card says what happened: ' + JSON.stringify(afterClear.msg));
    assert.equal(afterClear.stopDisabled, true, 'and Stop is disabled because there is nothing left to stop');
    // 2) a link the queue did not start is left alone
    const shelfStarted = await p.evaluate(async base => {
      // the queue holds a different link, so Clear is enabled, but the sound comes from a link the queue never started
      window.__vpMediaQueue349.replace([{ url: base + '/tone.wav?queued=1', name: 'queued.wav' }]);
      if (!window.__lpShowUrl303 || !window.__lpShowUrl303(base + '/tone.wav')) return 'no link player';
      const v = document.getElementById('lpVideo');
      try { await v.play(); } catch (e) {}
      for (let i = 0; i < 40; i++) { if (!v.paused) return 'playing'; await new Promise(r => setTimeout(r, 100)); }
      return 'did not start';
    }, origin);
    assert.equal(shelfStarted, 'playing', 'a link played outside the queue is playing: ' + shelfStarted);
    const preShelf = await p.evaluate(() => ({ rows: document.querySelectorAll('#mediaLinkQueueRows347 li').length, clearDisabled: (document.getElementById('mediaQueueClear347') || {}).disabled }));
    await p.evaluate(() => document.getElementById('mediaQueueClear347').click());
    await p.waitForTimeout(300);
    const afterShelf = await p.evaluate(() => ({ rows: document.querySelectorAll('#mediaLinkQueueRows347 li').length, pre: null,
      paused: (() => { const v = document.getElementById('lpVideo'); return v ? v.paused : null; })(),
      msg: (document.getElementById('mediaQueueMsg347') || {}).textContent || ''
    }));
    assert.equal(afterShelf.paused, false, 'a link the queue did not start keeps playing through a Clear');
    assert.match(afterShelf.msg, /Media queue cleared\./, 'and the card still says the queue was cleared: ' + JSON.stringify(afterShelf.msg) + ' pre=' + JSON.stringify(preShelf));
    assert.ok(!/Queue playback stopped/.test(afterShelf.msg), 'without claiming it stopped something it did not: ' + JSON.stringify(afterShelf.msg));
    assert.deepEqual(errors, []);
    console.log('PASS Clear ends the playback the queue started and leaves a link it did not start alone');
  } finally { await browser.close(); await new Promise(r => srv.close(r)); }
})().catch(e => { console.error(e); process.exitCode = 1; });

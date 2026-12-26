// Run: node tests/round7676-collections-load-says-the-queue-stopped.browser.cjs
// Round 7676: round 7673 made loading a collection stop the playback the queue owned, and the queue card says so - but
// the collections card, the one the reader clicked, still said only "Collection loaded. Pick a queued link to play."
// while the sound had just stopped. Both cards now say what happened, and neither claims a stop when nothing played.
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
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
    await p.goto(origin + '/?cb=cl', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(base => {
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
      localStorage.setItem('vp-media-collections349.v1', JSON.stringify([{ id: 'media-seed7676', name: 'Seeded set', items: [{ url: base + '/tone.wav', name: 'tone.wav' }] }]));
    }, origin);
    await p.goto(origin + '/?cb=cl2', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    const cardMsg = () => p.evaluate(() => (document.getElementById('mediaCollectionMsg349') || {}).textContent || '');
    const queueMsg = () => p.evaluate(() => (document.getElementById('mediaQueueMsg347') || {}).textContent || '');
    const paused = () => p.evaluate(() => { const v = document.getElementById('lpVideo'); return v ? v.paused : null; });
    const load = () => p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('#mediaCollections349 button')).find(x => /Load collection into media queue/.test(x.textContent || ''));
      if (!b) return 'no load button';
      b.click(); return 'clicked';
    });

    // 1) a queue-owned link is playing when the collection is loaded: both cards must say the playback stopped
    const started = await p.evaluate(async base => {
      window.__vpMediaQueue349.replace([{ url: base + '/tone.wav', name: 'tone.wav' }]);
      const btn = document.querySelector('#mediaLinkQueueRows347 button');
      if (!btn) return 'no row button';
      btn.click();
      for (let i = 0; i < 40; i++) { const v = document.getElementById('lpVideo'); if (v && !v.paused) return 'playing'; await new Promise(r => setTimeout(r, 100)); }
      return 'did not start';
    }, origin);
    assert.equal(started, 'playing', 'the queue started the link: ' + started);
    assert.equal(await load(), 'clicked');
    await p.waitForTimeout(400);
    assert.equal(await paused(), true, 'loading the collection stopped the playback the queue owned');
    const said = await cardMsg(), qSaid = await queueMsg();
    assert.match(said, /Queue playback stopped/, 'the card the reader clicked says the playback stopped, not just that the collection loaded: ' + JSON.stringify(said));
    assert.match(qSaid, /Queue playback stopped/, 'the queue card says the same thing: ' + JSON.stringify(qSaid));

    // 2) nothing is playing: the same line must not claim a stop that did not happen
    assert.equal(await load(), 'clicked');
    await p.waitForTimeout(400);
    const calm = await cardMsg();
    assert.doesNotMatch(calm, /Queue playback stopped/, 'with nothing playing the line does not claim a stop: ' + JSON.stringify(calm));
    assert.match(calm, /Collection loaded/, 'it still says the collection loaded: ' + JSON.stringify(calm));

    assert.deepEqual(errors, []);
    console.log('PASS loading a collection says the queue playback stopped, and says nothing of the kind when it did not');
  } finally { await browser.close(); srv.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

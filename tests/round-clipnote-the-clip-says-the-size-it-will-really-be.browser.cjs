// Picking a clip size the file is already smaller than must not pass in silence: the panel says what the clip will really be.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => (r.request().url().startsWith(origin) ? r.continue() : r.abort()));
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1400);
    // a 320x240 file, so a 720p choice can only be a ceiling
    require('./local-fixture.cjs')();
    await p.setInputFiles('#lpFile', '/tmp/clip-320x240.mp4');
    /* Round 16080 (w2): the load was waited out with a fixed 2200 ms, so on a busy box the file was still decoding and the
       guard failed on its own setup - measured on the base: "the file is 320x240: {w:0,h:0}". The wait is on the player
       now (up to 10 s for a real videoHeight); the claim and its control are unchanged. */
    let size = { w: 0, h: 0 };
    for (let i = 0; i < 40 && !(size.h > 0); i++) {
      size = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { w: v ? v.videoWidth : 0, h: v ? v.videoHeight : 0 }; });
      if (!(size.h > 0)) await p.waitForTimeout(250);
    }
    assert.equal(size.h, 240, 'the file is 320x240: ' + JSON.stringify(size));
    const pick = (val) => p.evaluate((val) => { const s = document.getElementById('clipRes587'); s.value = val; s.dispatchEvent(new Event('change', { bubbles: true })); }, val);
    const note = () => p.evaluate(() => { const n = document.getElementById('clipResNote5891'); return n ? { hidden: n.hidden, text: n.textContent.trim() } : null; });
    await pick('720'); await p.waitForTimeout(500);
    const big = await note();
    assert.ok(big, 'the panel has a line for the size it can really give');
    assert.ok(!big.hidden, 'picking 720p on a 320x240 file says what the clip will be: ' + JSON.stringify(big));
    assert.ok(/320x240/.test(big.text), 'the line names the file\'s own size: ' + JSON.stringify(big.text));
    assert.ok(/720/.test(big.text), 'the line names the size that was picked: ' + JSON.stringify(big.text));
    await pick('240'); await p.waitForTimeout(400);
    const small = await note();
    assert.ok(small.hidden, 'a size the file is already at needs no line: ' + JSON.stringify(small));
    await pick('0'); await p.waitForTimeout(400);
    assert.ok((await note()).hidden, 'Original needs no line either');
    console.log('round-clipnote ok: ' + JSON.stringify(big.text));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-clipnote FAIL: ' + (e && e.message)); process.exit(1); });

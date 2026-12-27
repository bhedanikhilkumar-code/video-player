// Round 9992 (worker 5): the two speed-chip dimming rules style a state the app never enters.
//
// #speedChips .chip:disabled and #rushSpeedChips .chip:disabled both set opacity and pointer-events, so the design expected
// a disabled speed chip. Nothing produces one: the eight speed chips and the three rush chips are enabled at boot, they stay
// enabled while a local file loads (sampled every 400 ms through the load), and no code writes .disabled on a speed chip -
// the only reference in the bundle is a reader, `if (chip && !chip.disabled)`, which is the leftover of a path that no
// longer exists.
//
// This guard records that as a fact rather than a requirement: it asserts the chips are there and that the state the rules
// style is absent in the states it drives. If a later round gives these chips a disabled state - a real design change - this
// fails, and the note above it is the place to say why the state was added.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const MEDIA = '/tmp/long120.mp4';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--autoplay-policy=no-user-gesture-required'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(700);

    const count = () => p.evaluate(() => ({
      speed: document.querySelectorAll('#speedChips .chip').length,
      speedOff: document.querySelectorAll('#speedChips .chip:disabled').length,
      rush: document.querySelectorAll('#rushSpeedChips .chip').length,
      rushOff: document.querySelectorAll('#rushSpeedChips .chip:disabled').length
    }));

    const boot = await count();
    assert.ok(boot.speed > 0, 'the speed chips exist (' + boot.speed + ')');
    assert.ok(boot.rush > 0, 'the rush speed chips exist (' + boot.rush + ')');
    assert.equal(boot.speedOff, 0, 'no speed chip is disabled at boot, so the dimming rule styles nothing');
    assert.equal(boot.rushOff, 0, 'no rush speed chip is disabled at boot');

    // Load a local file and sample through the load: a chip disabled while media loads would be the state the rule wants.
    if (fs.existsSync(MEDIA)) {
      await p.setInputFiles('#lpFile', MEDIA);
      for (let i = 0; i < 10; i++) {
        await p.waitForTimeout(400);
        const s = await count();
        assert.equal(s.speedOff, 0, 'no speed chip is disabled while a file loads (sample ' + i + ')');
        assert.equal(s.rushOff, 0, 'no rush speed chip is disabled while a file loads (sample ' + i + ')');
      }
    }
    const after = await count();
    console.log('ok: ' + boot.speed + ' speed chips and ' + boot.rush + ' rush chips, none disabled at boot'
      + (fs.existsSync(MEDIA) ? ' or through a local load' : ' (no fixture, boot only)')
      + '; the two dimming rules style a state the app never enters');
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

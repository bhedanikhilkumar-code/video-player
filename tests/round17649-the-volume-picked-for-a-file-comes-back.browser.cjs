// Round 17649 (w5): the volume picked for one device file comes back when that file is played again.
//
// The app's own words for the chip (Per-video volume, round 78): "with the chip on, the volume you pick is kept in the
// per-video memory next to speed, CC and the skip marks, and comes back on the next play." Measured on the base: with the
// chip on, file A set to 10%, file B opened (80%), file A opened again - the volume comes back 80%, not 10%. Speed memory
// in the same place does survive that trip, so the volume half is the odd one out.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = path.join(ROOT, 'tests/fixtures/device-1s.mp4');
const B = path.join(ROOT, 'tests/fixtures/device-2s.mp4');

function serve() {
  return new Promise((res, rej) => {
    const s = http.createServer((q, r) => {
      try {
        const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html';
        const f = path.join(ROOT, rel);
        if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
        const ext = path.extname(f);
        r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : ext === '.mp4' ? 'video/mp4' : 'application/octet-stream');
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

  const vol = () => p.evaluate(() => +document.getElementById('lpVideo').volume.toFixed(2));
  const rate = () => p.evaluate(() => +document.getElementById('lpVideo').playbackRate.toFixed(2));

  // the chip the app documents for this
  await p.evaluate(() => { const sw = document.getElementById('pvVolBtn'); if (sw) { sw.scrollIntoView(); sw.click(); } });
  await p.waitForTimeout(400);
  const chip = await p.evaluate(() => { const sw = document.getElementById('pvVolBtn'); return sw ? sw.getAttribute('aria-pressed') : null; });
  assert.equal(chip, 'true', 'the per-video volume chip is on');
  // the speed memory next to it, on, for the control at the end
  await p.evaluate(() => { const sm = document.getElementById('lpSpdMemBtn299'); if (sm) { sm.scrollIntoView(); sm.click(); } });
  await p.waitForTimeout(300);

  await p.setInputFiles('#lpFile', A);
  await p.waitForTimeout(1600);
  await p.evaluate(() => { const v = document.getElementById('lpVol10Btn'); if (v) v.click(); });
  await p.waitForTimeout(600);
  assert.equal(await vol(), 0.1, 'file A plays at the 10% picked for it');

  // a second file, then back to the first: the volume picked for A must come back
  await p.setInputFiles('#lpFile', B);
  await p.waitForTimeout(1700);
  await p.setInputFiles('#lpFile', A);
  await p.waitForTimeout(1900);
  const back = await vol();
  assert.equal(back, 0.1, 'file A comes back at the 10% it was left at, not the default 80%: got ' + back);

  // speed in the same per-video memory does survive that trip - the control for this round
  await p.evaluate(() => { const s = document.getElementById('lpSpeed2Btn'); if (s) s.click(); });
  await p.waitForTimeout(500);
  assert.equal(await rate(), 2, 'file A runs at the 2x picked for it');
  await p.setInputFiles('#lpFile', B);
  await p.waitForTimeout(1700);
  await p.setInputFiles('#lpFile', A);
  await p.waitForTimeout(1900);
  assert.equal(await rate(), 2, 'and the speed picked for A comes back after another file, the way its volume should');

  assert.deepEqual(errs, [], 'the page threw nothing: ' + errs.join(' | '));
  await b.close(); srv.close();
  console.log('PASS the volume and the speed picked for a device file both come back after another file is played');
})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });

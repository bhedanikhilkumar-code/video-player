// Round 17709 (w5): the mute picked for one device file comes back when that file is played again, and a file with
// no mute of its own starts at the global Start sound setting.
//
// Measured on the base, per-video memory chip on: file A muted, file B opened - B opens muted too (the mute is carried
// forward), and A opened again comes back UNMUTED. The mute travelled in one direction only and nothing said so. The
// app's own words for the setting that should decide a file with no record ("Start sound", its Remember chip): "Remember
// keeps the last level", with "Muted" one of the choices.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const A = path.join(ROOT, 'tests/fixtures/device-1s.mp4');
const B = path.join(ROOT, 'tests/fixtures/device-2s.mp4');
const C = path.join(ROOT, 'tests/fixtures/device-3s.mp4');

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

  const muted = () => p.evaluate(() => document.getElementById('lpVideo').muted);
  const waitMuted = async (want, ms) => {
    const until = Date.now() + ms;
    let last = null;
    while (Date.now() < until) { last = await muted(); if (last === want) return last; await p.waitForTimeout(200); }
    return last;
  };
  const open = async (f) => {
    await p.setInputFiles('#lpFile', f);
    // wait for the file's own metadata, bounded: a loaded box can take longer than a fixed sleep
    await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState > 0 && !v.hidden; }, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(600);
  };

  // the per-video memory switch the app documents for keeping a file's own audio
  await p.evaluate(() => { const sw = document.getElementById('pvVolBtn'); if (sw) { sw.scrollIntoView(); sw.click(); } });
  await p.waitForTimeout(400);
  assert.equal(await p.evaluate(() => document.getElementById('pvVolBtn').getAttribute('aria-pressed')), 'true', 'the per-video memory chip is on');

  await open(A);
  await p.evaluate(() => { const m = document.getElementById('lpMuteBtn'); if (m) m.click(); });
  await p.waitForTimeout(300);
  assert.equal(await waitMuted(true, 6000), true, 'file A is muted when its mute chip is pressed');

  // the file after it does not inherit the mute: it has no record, so the global Start sound decides
  await open(B);
  assert.equal(await waitMuted(false, 6000), false, 'a file with no mute of its own starts at the global setting, not at the mute the file before it left');

  // and the file that was muted comes back muted
  await open(A);
  assert.equal(await waitMuted(true, 6000), true, 'file A comes back muted, the way its volume and speed come back');

  // a file with no record of its own follows the global Start sound setting: Muted
  await p.evaluate(() => {
    const chips = [].slice.call(document.querySelectorAll('button.chip[data-value]'));
    const m = chips.filter((c) => c.dataset.value === 'muted')[0];
    if (m) { m.scrollIntoView(); m.click(); }
  });
  await p.waitForTimeout(400);
  await open(C);
  assert.equal(await waitMuted(true, 6000), true, 'with Start sound set to Muted, a file with no record of its own opens muted');

  assert.deepEqual(errs, [], 'the page threw nothing: ' + errs.join(' | '));
  await b.close(); srv.close();
  console.log('PASS the mute picked for a device file comes back, and a file with no mute follows the Start sound setting');
})().catch((e) => { console.error(e && e.stack ? e.stack : e); process.exit(1); });

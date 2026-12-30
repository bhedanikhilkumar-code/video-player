// Round 8762 (w6): the per-video memory chips answered "Load a video first." with a device file playing.
//
// "Remember this speed", "Remember the A-B loop", "Remember the rotation per video" and "Remember the picture look per
// video" (and the zoom memory) all pin something to the playing YouTube video, and all five guards said "Load a video
// first." when no YouTube video was loaded. With a device file on screen that sentence is false: a video is loaded and
// playing. The chips cannot work for a device file, so the sentence has to say that instead of denying the video.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FILE = process.env.VP_VIDEO || path.join(ROOT, 'tests', 'round9377-three-second-silence.mp4');
const CHIPS = ['speedMemBtn278', 'abMemBtn278', 'rotMemBtn279', 'picMemBtn279', 'zoomMemBtn357'];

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
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try { localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true })); localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });

  const toast = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? (t.textContent || '').replace(/\s+/g, ' ').trim() : ''; });

  // 1. Nothing loaded at all: the old sentence is the right one and must survive.
  await p.evaluate(() => { const e = document.getElementById('speedMemBtn278'); if (e) e.click(); });
  await p.waitForTimeout(700);
  const empty = await toast();
  assert.match(empty, /load a video first/i, 'with nothing loaded the chip still asks for a video: ' + empty);

  // 2. A device file playing: the chip must say why it cannot help, not that no video is loaded.
  await p.setInputFiles('#lpFile', [FILE]);
  /* Round 16066 (w2): the load was waited out with a fixed 1600 ms, so on a busy box the file was still decoding and the
     guard failed on its own setup - measured on the base: duration 0 at the fixed wait, and the same load reached 12 s of
     duration a moment later. The wait is on the player now, and the control stays: the chips are tapped only once a real
     duration is on the element, and each of them must then name YouTube instead of denying the video. */
  let dur = 0;
  for (let i = 0; i < 40 && !(dur > 0); i++) {
    dur = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return v ? (v.duration || 0) : 0; });
    if (!(dur > 0)) await p.waitForTimeout(250);
  }
  assert.ok(dur > 0, 'the device file must be loaded before the chips are tapped (waited 10 s for a duration, saw ' + dur + ')');

  for (const id of CHIPS) {
    const there = await p.evaluate((id) => !!document.getElementById(id), id);
    if (!there) continue;
    await p.evaluate(() => { const t = document.getElementById('vpToast'); if (t) t.textContent = ''; });
    await p.evaluate((id) => { const e = document.getElementById(id); e.scrollIntoView({ block: 'center' }); e.click(); }, id);
    await p.waitForTimeout(700);
    const said = await toast();
    assert.doesNotMatch(said, /load a video first/i, id + ' must not deny the device file that is playing: ' + said);
    assert.match(said, /youtube/i, id + ' names what the memory needs: ' + said);
  }

  await browser.close(); srv.close();
  console.log('round8762: the memory chips name YouTube with a device file playing, and still ask for a video when none is loaded');
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

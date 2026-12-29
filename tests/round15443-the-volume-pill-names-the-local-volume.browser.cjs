// Guard (round 15443): the arrow keys on a local file must move the app's own volume control with the video.
// Measured on the base: three ArrowDown presses took the file to 85% while the pill said "80%" - it reads the YouTube
// volume slider, which has nothing to do with the file on screen.
const fs = require('node:fs'), http = require('node:http'), path = require('node:path');
const { chromium } = require('playwright');
const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
function serve() { return new Promise((res, rej) => { const s = http.createServer((q, r) => { try {
  const rel = new URL(q.url, 'http://l').pathname.replace(/^\//, '') || 'index.html'; const f = path.join(ROOT, rel);
  if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; r.end('nope'); return; }
  const ext = path.extname(f); r.setHeader('content-type', ext === '.html' ? 'text/html; charset=utf-8' : ext === '.js' ? 'text/javascript; charset=utf-8' : 'application/octet-stream'); r.end(fs.readFileSync(f));
} catch (e) { r.statusCode = 500; r.end('err'); } }); s.on('error', rej); s.listen(0, '127.0.0.1', () => res(s)); }); }
(async () => {
  const srv = await serve(); const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 1600 } });
  await ctx.addInitScript(() => { try {
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-tips-off.v1', '1');
  } catch (e) {} });
  const dead = (r) => r.abort('failed'); await ctx.route('**youtube.com/**', dead); await ctx.route('**youtube-nocookie.com/**', dead);
  const p = await ctx.newPage(); await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForFunction(() => document.readyState === 'complete', null, { timeout: 30000 }); await p.waitForTimeout(600);
  await p.locator('#lpFile').setInputFiles(path.resolve(ROOT, 'tests/round9218-thirty-seconds.mp4'));
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.currentSrc && v.readyState >= 1; }, null, { timeout: 20000 });
  await p.waitForTimeout(800);
  const state = () => p.evaluate(() => { const hud = document.getElementById('volHud'); const v = document.getElementById('lpVideo');
    const vol = document.getElementById('vol');
    var gain = document.getElementById('lpGain');
    return { slider: gain ? gain.value : null, youtube: vol ? vol.value : null, video: v ? Math.round(v.volume * 100) : null,
      hudOn: hud ? hud.classList.contains('on') : null, hudText: hud ? (hud.innerText || '').replace(/\s+/g, ' ').trim() : '' }; });
  await p.locator('#lpVideo').click({ position: { x: 20, y: 20 } }).catch(() => {});
  await p.waitForTimeout(300);
  for (let i = 0; i < 3; i++) {
    await p.evaluate(() => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true })));
    await p.waitForTimeout(200);
  }
  await p.waitForTimeout(300);
  const after = await state();
  const sliderFollows = after.hudOn === true;
  const pillTells = after.hudText.indexOf(after.video + '%') >= 0;
  console.log('after  ' + JSON.stringify(after));
  console.log(sliderFollows ? 'GREEN: the volume pill answers the arrow keys' : 'RED: the volume pill did not appear');
  console.log(pillTells ? 'GREEN: the volume pill names the volume the file is playing at' : 'RED: the volume pill says "' + after.hudText + '" while the file plays at ' + after.video + '%');
  await ctx.close(); await browser.close(); srv.close();
  process.exit(sliderFollows && pillTells ? 0 : 1);
})().catch((e) => { console.log(String((e && e.stack) || e).slice(0, 700)); process.exit(1); });

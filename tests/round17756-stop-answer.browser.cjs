// Round 17778 (w13): the lock screen's Stop control answers.
//
// The local file registers seven media-session actions and not the eighth: measured on the base with a file playing,
// setActionHandler was called for play, pause, previoustrack, nexttrack, seekbackward, seekforward and seekto, and never
// for "stop" - so the operating system's Stop button, where it draws one, did nothing.
//
// This guard holds both halves: "stop" is registered while a file plays, and calling it stops the file at 0 and clears the
// card, rather than pausing where it was.
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const fails = [];
  const ok = (cond, msg) => { if (!cond) fails.push(msg); else console.log('  ok  ' + msg); };
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await ctx.addInitScript(() => {
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-lang-offer.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    window.__msSeen = {}; window.__msFns = {};
    try {
      const ms = navigator.mediaSession, orig = ms.setActionHandler.bind(ms);
      ms.setActionHandler = function (a, h) { window.__msSeen[a] = !!h; window.__msFns[a] = h; return orig(a, h); };
    } catch (e) {}
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(60000);
  await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 120000 });
  await p.waitForTimeout(800);
  await p.setInputFiles('#lpFile', [path.join(root, 'tests/round9218-thirty-seconds.mp4'), path.join(root, 'tests/round9377-one-second-silence.mp4')]);
  await p.waitForTimeout(700);
  await p.evaluate(() => { const b = document.getElementById('playBtn'); if (b) b.click(); });
  await p.evaluate(async () => { const v = document.getElementById('lpVideo'); v.muted = true; try { await v.play(); } catch (e) {} });
  await p.waitForTimeout(1500);
  const playing = await p.evaluate(() => { const v = document.getElementById('lpVideo'); return { ct: +v.currentTime.toFixed(2), paused: v.paused }; });
  console.log('  playing: ' + JSON.stringify(playing));
  const seen = await p.evaluate(() => window.__msSeen);
  console.log('  actions: ' + JSON.stringify(seen));
  ok(seen.stop === true, 'the session registers a stop handler while a file plays');
  const after = await p.evaluate(async () => {
    const v = document.getElementById('lpVideo'), fn = (window.__msFns || {}).stop;
    if (!fn) return { ran: false };
    try { fn({ action: 'stop' }); } catch (e) { return { ran: 'threw ' + e.message }; }
    await new Promise((r) => setTimeout(r, 600));
    const m = navigator.mediaSession.metadata;
    return { ran: true, paused: v.paused, ct: +v.currentTime.toFixed(2), meta: m ? m.title : null, state: navigator.mediaSession.playbackState };
  });
  console.log('  after stop: ' + JSON.stringify(after));
  ok(after.ran === true, 'the stop handler runs');
  ok(after.paused === true, 'stop leaves the file paused');
  ok(after.ct === 0, 'stop leaves the file at 0, not where it was (' + JSON.stringify(after.ct) + ')');
  ok(after.meta === null, 'stop clears the card (' + JSON.stringify(after.meta) + ')');
  await br.close(); srv.close();
  if (fails.length) { console.log('HARNESS-FAIL ' + fails.join(' | ')); process.exit(1); }
  console.log('PASS ' + path.basename(__filename) + ' - every assertion passed');
})().catch((e) => { console.log('HARNESS-FAIL ' + (e && e.message)); process.exit(1); });

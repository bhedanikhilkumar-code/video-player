// Round 13583 (w17), repaired in round 17617 (w5): the timing panel says what it needs when it cannot be used.
//
// The panel this guard pinned (#pcStatus509 / #pcAdd509 / #pcName509 / #pcTime509, a cue card with a name and a time) is
// gone from the app - a later round replaced it with the frame-pacing panel (#pcStatus565 / #pcStart565). So this is not a
// locator swap: the assertions are written again against the panel that exists, holding the same intent, that a panel which
// cannot be used says what it needs and stops asking once it has it.
//
// Measured on this tree before the pin was written:
//  - with no device file open the panel says "Play a device video to capture timing." and Start pacing capture is disabled;
//  - after the app's own device-file control (#lpFile) loads a real video, that asking line is gone.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const FIXTURE = path.join(ROOT, 'tests/fixtures/device-1s.mp4');
const ASKS = 'Play a device video to capture timing.';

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
  const problems = [];
  for (const W of [390, 320]) {
    const ctx = await b.newContext({ viewport: { width: W, height: 720 }, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
    await ctx.addInitScript(() => { try { localStorage.setItem('vp-tour.v1', '1'); } catch (e) {} });
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'commit' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(1200);

    const panel = () => p.evaluate(() => {
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
      const st = document.getElementById('pcStatus565');
      const start = document.getElementById('pcStart565');
      return { panel: !!document.getElementById('framePacing565'), status: st ? (st.textContent || '').trim() : '(no status)', startDisabled: start ? !!start.disabled : null };
    });

    const noFile = await panel();
    if (!noFile.panel) problems.push(W + ' px: the frame-pacing panel is not on the page');
    if (noFile.status !== ASKS) problems.push(W + ' px, no device file: the panel says ' + JSON.stringify(noFile.status) + ' where it should say ' + JSON.stringify(ASKS));
    if (noFile.startDisabled !== true) problems.push(W + ' px, no device file: Start pacing capture is not disabled (disabled ' + noFile.startDisabled + ')');

    // The app's own device-file control, so the file reaches the panel the way a person's file does.
    await p.setInputFiles('#lpFile', FIXTURE);
    await p.waitForTimeout(2000);
    const withFile = await panel();
    if (withFile.status === ASKS) problems.push(W + ' px, a device video open: the panel still asks for one (' + JSON.stringify(withFile.status) + ')');

    console.log(W + ' px: no file -> ' + JSON.stringify(noFile.status) + ' (Start disabled ' + noFile.startDisabled + '); with a device video -> ' + JSON.stringify(withFile.status) + ' (Start disabled ' + withFile.startDisabled + ')');
    await ctx.close();
  }
  await b.close(); srv.close();
  if (problems.length) { console.error('Round 13583: FAIL - the timing panel does not say what it needs:\n  ' + problems.join('\n  ')); process.exit(1); }
  console.log('Round 13583: the timing panel asks for a device video when it has none, and stops asking once one is open, at 390 and 320 px');
})().catch((e) => { console.error(e); process.exit(1); });

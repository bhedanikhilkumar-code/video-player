// Round 14649 (w2): the retry chip of a failed attempt does not stand over the attempt that replaced it, and one retry
// is one load.
//
// Measured on the base: a load failed ("This video is taking too long to load..."), the Try again chip came up, and a
// fresh attempt from the Load button cleared the error line but left the chip standing over the loading skeleton for the
// whole attempt - the app offered a control for a failure it had already replaced, and pressing it started the same load
// again. Tapping the chip twice in one task also built two frames and made two embed requests for one retry.
//
// This guard drives the real page. The embed routes fail fast on the first attempt, then hang on the next one so the
// loading window is wide and honest, and answer with a stub player that reports onReady at the end. The watchdog is
// shortened to 1200ms so a failure is quick. The retry's own requests are counted and compared with the attempt that
// failed.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const SLOW = 'This video is taking too long to load. Check your internet, or tap Try again.';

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

// A stub player that reports itself ready, the way the real frame does once it can play.
const READY = '<!doctype html><html><body><script>setTimeout(function(){try{'
  + 'parent.postMessage(JSON.stringify({event:"onReady"}),"*");'
  + 'parent.postMessage(JSON.stringify({event:"initialDelivery",info:{duration:212,videoData:{video_id:"dQw4w9WgXcQ",title:"Stub video"}}}),"*");'
  + '}catch(e){}},400);</script>ready</body></html>';

const idOf = (u) => { const m = /\/embed\/([A-Za-z0-9_-]{11})/.exec(u); return m ? m[1] : ''; };
const startOf = (u) => { try { return new URL(u).searchParams.get('start'); } catch (e) { return null; } };
const failed = () => {
  const pe = document.getElementById('playerError');
  const rt = document.getElementById('playerRetryBtn');
  return !!(pe && !pe.hidden && rt && !rt.hidden);
};

(async () => {
  const srv = await serve();
  const origin = 'http://127.0.0.1:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const ctx = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 900 } });
  await ctx.addInitScript(() => { try {
    if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-tips-off.v1', '1');
    window.__vpWatchMs = 1200; // a failure is quick here; the real page waits 12s
  } catch (e) {} });
  const state = { mode: 'abort' }; // abort: fails at once; hang: a slow attempt; ready: the frame comes up
  const embeds = [];
  const handler = (r) => {
    const u = r.request().url();
    if (/\/embed\//.test(u)) embeds.push(u);
    if (state.mode === 'ready') return r.fulfill({ status: 200, contentType: 'text/html', body: READY });
    if (state.mode === 'hang') return; // never answered: the attempt stays loading
    return r.abort('failed');
  };
  await ctx.route('**youtube.com/**', handler);
  await ctx.route('**youtube-nocookie.com/**', handler);
  await ctx.route('**googlevideo.com/**', handler);
  const p = await ctx.newPage();
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // 1. an attempt that fails: the line and its chip, so the rest of the guard is about a real failure
  await p.fill('#linkInput', 'https://youtu.be/dQw4w9WgXcQ?t=90');
  await p.click('#loadBtn');
  await p.waitForFunction(failed, null, { timeout: 9000 });
  const first = await p.evaluate(() => {
    const pe = document.getElementById('playerError'), rt = document.getElementById('playerRetryBtn');
    return { line: (pe.textContent || '').replace(/\s+/g, ' ').trim(), chip: !!(rt && !rt.hidden) };
  });
  assert.equal(first.line, SLOW, 'the failed attempt says why it failed: ' + JSON.stringify(first));
  assert.equal(first.chip, true, 'a failed attempt offers Try again: ' + JSON.stringify(first));
  const firstUrl = embeds[embeds.length - 1] || '';
  assert.equal(idOf(firstUrl), 'dQw4w9WgXcQ', 'the first attempt asked for the link it was given: ' + firstUrl);

  // 2. a fresh attempt from the Load button: the moment it starts, the old line and the old chip both go.
  //    Read synchronously inside the same task as the tap, because a slow attempt is exactly the window this is about.
  state.mode = 'hang';
  const mid = await p.evaluate(() => {
    document.getElementById('loadBtn').click();
    const pe = document.getElementById('playerError'), rt = document.getElementById('playerRetryBtn');
    return {
      line: pe && !pe.hidden ? (pe.textContent || '').replace(/\s+/g, ' ').trim() : '',
      chip: !!(rt && !rt.hidden),
    };
  });
  assert.equal(mid.line, '', 'the old error line is gone the moment the new attempt starts: ' + JSON.stringify(mid));
  assert.equal(mid.chip, false,
    'the Try again chip of the failed attempt is gone the moment the new attempt starts, not standing over the loading skeleton: ' + JSON.stringify(mid));
  await p.waitForTimeout(400);
  const running = await p.evaluate(() => {
    const s = document.querySelector('.frame-skel');
    return { skel: !!(s && s.getClientRects().length) };
  });
  assert.equal(running.skel, true, 'a new attempt is really loading while this is checked: ' + JSON.stringify(running));

  // 3. the chip belongs to the failure, not to the tap: it comes back when this attempt fails too
  await p.waitForFunction(failed, null, { timeout: 9000 });
  const again = await p.evaluate(() => {
    const rt = document.getElementById('playerRetryBtn');
    return { chip: !!(rt && !rt.hidden) };
  });
  assert.equal(again.chip, true, 'the chip comes back when the new attempt fails as well: ' + JSON.stringify(again));

  // 4. one retry is one load: a double tap in one task is one retry, and it asks for the same video and start second
  const beforeTap = embeds.length;
  await p.evaluate(() => { const b = document.getElementById('playerRetryBtn'); b.click(); b.click(); });
  await p.waitForTimeout(700);
  const fired = embeds.slice(beforeTap);
  assert.equal(fired.length, 1, 'a double tap on Try again fires one load, not two: ' + JSON.stringify(fired));
  assert.equal(idOf(fired[0]), idOf(firstUrl), 'the retry asks for the video that failed: ' + JSON.stringify([firstUrl, fired[0]]));
  assert.equal(startOf(fired[0]), startOf(firstUrl), 'the retry keeps the start second that failed: ' + JSON.stringify([firstUrl, fired[0]]));

  // 5. a retry that works leaves no error line and no chip behind
  await p.waitForFunction(failed, null, { timeout: 9000 });
  state.mode = 'ready';
  await p.click('#playerRetryBtn');
  await p.waitForTimeout(1600);
  const ok = await p.evaluate(() => {
    const pe = document.getElementById('playerError'), rt = document.getElementById('playerRetryBtn');
    return {
      line: pe && !pe.hidden ? (pe.textContent || '').replace(/\s+/g, ' ').trim() : '',
      chip: !!(rt && !rt.hidden),
    };
  });
  assert.equal(ok.line, '', 'a retry that succeeds leaves no old error line: ' + JSON.stringify(ok));
  assert.equal(ok.chip, false, 'a retry that succeeds leaves no Try again chip: ' + JSON.stringify(ok));

  await browser.close(); srv.close();
  console.log('round14649: a new attempt clears the failed chip, one tap is one retry, and a working retry leaves no line -',
    JSON.stringify({ first, mid, again, retry: fired[0] }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

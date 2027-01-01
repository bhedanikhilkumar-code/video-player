// Round 14655 (w2): a retry asks for the clip that failed, end second included.
//
// Measured on the base: a clipped load (?url=...&from=30&to=60) asked the embed for start=30&end=60, the load failed,
// and the Try again chip asked for start=30 with no end at all - so the clip that failed came back playing past its clip
// end. The end second lived only in the first loadVideo call's argument; the retry passed null.
//
// This guard drives the real page: it boots on the clipped link, aborts the embed routes so the attempt fails, and reads
// both embed requests - the one that failed and the one the retry made - requiring the same video, the same start second
// and the same end second.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const CLIP = '/?url=https%3A%2F%2Fyoutu.be%2FdQw4w9WgXcQ&from=30&to=60';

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

const idOf = (u) => { const m = /\/embed\/([A-Za-z0-9_-]{11})/.exec(u); return m ? m[1] : ''; };
const param = (u, k) => { try { return new URL(u).searchParams.get(k); } catch (e) { return null; } };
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
  const embeds = [];
  const handler = (r) => {
    const u = r.request().url();
    if (/\/embed\//.test(u)) embeds.push(u);
    return r.abort('failed');
  };
  await ctx.route('**youtube.com/**', handler);
  await ctx.route('**youtube-nocookie.com/**', handler);
  await ctx.route('**googlevideo.com/**', handler);
  const p = await ctx.newPage();
  await p.goto(origin + CLIP, { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });

  // 1. the clipped load really asks for its clip: the start and the end are both there before anything fails
  await p.waitForFunction(failed, null, { timeout: 12000 });
  const first = embeds[embeds.length - 1] || '';
  assert.equal(idOf(first), 'dQw4w9WgXcQ', 'the clipped load asked for the video: ' + first);
  assert.equal(param(first, 'start'), '30', 'the clipped load asked for its start second: ' + first);
  assert.equal(param(first, 'end'), '60', 'the clipped load asked for its end second: ' + first);

  // 2. the retry asks for the same thing the failed attempt asked for - the clip end included
  const before = embeds.length;
  await p.click('#playerRetryBtn');
  await p.waitForTimeout(700);
  const fired = embeds.slice(before);
  assert.equal(fired.length, 1, 'the retry made one request: ' + JSON.stringify(fired));
  const retry = fired[0];
  assert.equal(idOf(retry), idOf(first), 'the retry asks for the video that failed: ' + JSON.stringify([first, retry]));
  assert.equal(param(retry, 'start'), param(first, 'start'),
    'the retry keeps the start second that failed: ' + JSON.stringify([first, retry]));
  assert.equal(param(retry, 'end'), param(first, 'end'),
    'the retry keeps the end second that failed, so the clip does not play past its end: ' + JSON.stringify([first, retry]));

  await browser.close(); srv.close();
  console.log('round14655: a retry of a clipped load asks for the same start and the same end -', JSON.stringify({ first, retry }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

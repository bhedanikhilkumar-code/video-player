// Round 14667 (w2): a pasted link that names a clip opens as a clip - the end second is read too.
//
// Measured on the base: pasting https://youtu.be/dQw4w9WgXcQ?t=30&to=60 into the link box and pressing Load asked the
// embed for start=30 only - the clip end in the link was dropped, so the video opened from 0:30 and played to its own
// end. The link reader took t/start/time_continue and had no reader for to/end at all.
//
// This guard drives the real page with the embed routes aborted: the box's own request carries the clip, a plain link
// still carries no end (nothing is invented), and the Try again chip keeps both seconds.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { chromium } = require('playwright');

const ROOT = process.env.VP_ROOT || path.resolve(__dirname, '..');
const CLIP_LINK = 'https://youtu.be/dQw4w9WgXcQ?t=30&to=60';
const PLAIN_LINK = 'https://youtu.be/dQw4w9WgXcQ';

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
  await p.goto(origin + '/', { waitUntil: 'commit' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  // 1. a pasted clip link opens as a clip: the box's own request carries the start and the end
  await p.fill('#linkInput', CLIP_LINK);
  await p.click('#loadBtn');
  await p.waitForTimeout(400);
  const clip = embeds[embeds.length - 1] || '';
  assert.equal(param(clip, 'start'), '30', 'the pasted clip link starts at its start second: ' + clip);
  assert.equal(param(clip, 'end'), '60',
    'the pasted clip link ends at the end second it names, so a link that names a clip opens as a clip: ' + clip);

  // 2. a plain link still carries no end - the end is read from the link, not invented
  await p.fill('#linkInput', PLAIN_LINK);
  await p.click('#loadBtn');
  await p.waitForTimeout(400);
  const plain = embeds[embeds.length - 1] || '';
  assert.equal(param(plain, 'end'), null, 'a plain link carries no end second: ' + plain);

  // 3. and the retry of the clipped attempt keeps both seconds (round 14655's rule, over this new path)
  await p.fill('#linkInput', CLIP_LINK);
  await p.click('#loadBtn');
  await p.waitForFunction(failed, null, { timeout: 9000 });
  const failedUrl = embeds[embeds.length - 1] || '';
  const before = embeds.length;
  await p.click('#playerRetryBtn');
  await p.waitForTimeout(700);
  const retry = embeds[embeds.length - 1] || '';
  assert.equal(embeds.length, before + 1, 'the retry made one request: ' + JSON.stringify(embeds.slice(before)));
  assert.equal(param(retry, 'start'), param(failedUrl, 'start'), 'the retry keeps the start: ' + JSON.stringify([failedUrl, retry]));
  assert.equal(param(retry, 'end'), param(failedUrl, 'end'), 'the retry keeps the clip end: ' + JSON.stringify([failedUrl, retry]));

  await browser.close(); srv.close();
  console.log('round14667: a pasted clip link opens as a clip and its retry keeps both seconds -', JSON.stringify({ clip, plain, retry }));
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

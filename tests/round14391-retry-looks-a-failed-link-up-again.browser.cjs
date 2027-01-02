// GUARD-BUDGET: 105 s - the stub plus two failed downloads and their Retry, measured 30 s alone on this box (2026-12-25). Raised to 105 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14391 (downloader): Retry after a link that failed looks the link up again.
//
// The Retry chip is one chip with several meanings, and the card decides which by the failure. Measured before this round: a download
// that failed because the link itself would not resolve (extract_failed, the live server's answer to a dead link: "The media request
// failed. Try another supported link.") put the chip back on the same request, so tapping Retry posted the same dead link again and the
// person read the same sentence - a chip that repeats a failure it cannot change. This guard holds the two halves apart: a link failure
// retries by looking the link up, and a failure that is not about the link still retries the download itself.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());

  let failWith = 'extract_failed';
  let n = 0;
  const posts = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}');
      posts.push(body);
      if (body.type === 'info') return route.fulfill(json({ id: 'i' + (++n) }));
      return route.fulfill(json({ id: 'd' + (++n) }));
    }
    if (url.pathname.startsWith('/tasks/i')) return route.fulfill(json({ id: url.pathname.slice(7), type: 'info', status: 'done',
      result: { title: 'Fixture', duration: 60, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname.startsWith('/tasks/d')) return route.fulfill(json({ id: url.pathname.slice(7), type: 'download', status: 'error',
      error: { code: failWith, message: failWith === 'extract_failed' ? 'The media request failed. Try another supported link.' : 'That clip is 900 MB, and this free server keeps files up to 100 MB. Try a shorter range.' } }));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);

  async function startDownload() {
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.click('#dlVideoBtn');
    await p.waitForTimeout(2500);
    assert.equal(await p.evaluate(() => { const e = document.getElementById('dlRetryBtn'); return e ? !!e.hidden : true; }), false, 'the Retry chip is offered after a failure');
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    // 1. a link that will not resolve: Retry looks the link up again
    failWith = 'extract_failed';
    await startDownload();
    posts.length = 0;
    await p.click('#dlRetryBtn');
    await p.waitForTimeout(2500);
    assert.ok(posts.some((b) => b.type === 'info'), 'Retry after a link failure looks the link up again: ' + JSON.stringify(posts.map((b) => b.type)));
    assert.ok(!posts.some((b) => b.type === 'download'), 'and does not fire the same dead link at the server again: ' + JSON.stringify(posts.map((b) => b.type)));

    // 2. a failure that is not about the link: Retry sends the download itself again
    failWith = 'too_large';
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 }).catch(() => {});
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.click('#dlVideoBtn');
    await p.waitForTimeout(2500);
    posts.length = 0;
    await p.click('#dlRetryBtn');
    await p.waitForTimeout(2500);
    assert.ok(posts.some((b) => b.type === 'download'), 'a failure that is not about the link still retries the download: ' + JSON.stringify(posts.map((b) => b.type)));

    console.log('PASS - Retry looks a failed link up again, and still retries a download that failed for another reason');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

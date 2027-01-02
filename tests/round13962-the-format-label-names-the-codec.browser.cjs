// GUARD-BUDGET: 60 s - measured 13 s alone on this box (2026-12-24), against the 30 s default it would inherit otherwise.
// Round 13962 (downloader): the format label names the codec, and the filename hint tells the truth.
//
// The card's format list named the resolution, the container and the size, and never the codec the server sends on every format -
// so two 1080p mp4 rows that differ only in codec read the same, and which one plays on an older phone was a coin toss. The
// filename hint said "Leave it empty to keep the site's own name." while the server's default name is the media title.
//
// This drives the card with a stubbed API that reports exactly that pair and holds two things: each label names its own codec
// (H.264 and VP9, not one shared name), and the hint says the title is the default and no longer promises the site's own name.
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
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [
          { id: '137', ext: 'mp4', kind: 'video', height: 1080, vcodec: 'avc1.640028', acodec: 'none', size: 20000000 },
          { id: '248', ext: 'webm', kind: 'video', height: 1080, vcodec: 'vp9', acodec: 'none', size: 15000000 }
        ], subtitles: {}, audio: ['mp3'] } }));
    return route.fulfill(json({ id: 'd1', type: 'download', status: 'done', progress: 100 }));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    // 1. each row names its own codec, so two rows that differ only in codec read differently
    const labels = await p.$$eval('#dlFmt option', (os) => os.map((o) => o.textContent.trim()));
    const mp4 = labels.find((l) => /mp4/i.test(l)) || '';
    const webm = labels.find((l) => /webm/i.test(l)) || '';
    assert.ok(mp4, 'the mp4 row is in the list: ' + JSON.stringify(labels));
    assert.ok(webm, 'the webm row is in the list: ' + JSON.stringify(labels));
    assert.match(mp4, /H\.264/, 'the mp4 row names its codec: ' + mp4);
    assert.match(webm, /VP9/, 'the webm row names its codec: ' + webm);
    assert.notEqual(mp4.replace(/mp4/i, ''), webm.replace(/webm/i, ''), 'the two rows do not read as the same thing');

    // 2. the filename hint says what the default really is
    const hint = await p.$eval('#dlNameHint', (e) => e.textContent.trim());
    assert.match(hint, /video'?s title/i, 'the hint names the video title as the default: ' + hint);
    assert.ok(!/site'?s own name/i.test(hint), 'the hint no longer promises the site\'s own name: ' + hint);

    console.log('PASS - the format label names the codec and the filename hint names the real default');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// GUARD-BUDGET: 90 s - the stub and one run of the card, measured 15 s alone on this box (2026-12-27).
// Round 14706 (downloader): while a range is set, the card says its duration and sizes are the whole file's.
//
// Measured on this tree (browser, stubbed API, 2026-12-27): a source of 3:34 with two formats offered as "720p mp4 H.264 (~12 MB)"
// and "360p mp4 H.264 (~4.0 MB)", and From 0 / To 10 typed into the two fields, left the card reading "SoundCloud - 3:34" with both
// sizes unchanged and nothing anywhere saying the clip comes back shorter. The POST was right (from 0, to 10); every number on the
// card described a file the person was not going to get. A ten-second clip of that pick arrives around 180 KB.
//
// Two claims, two proofs: the sentence is there when a range is set, and it is not there when no range is set.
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
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 214, thumbnail: '', uploader: 'F', site: 'SoundCloud', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f', acodec: 'mp4a', size: 12582912 },
                  { id: '18', ext: 'mp4', kind: 'video+audio', height: 360, vcodec: 'avc1.4d401e', acodec: 'mp4a', size: 4194304 }],
        subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.removeItem('vp-dl-task.v1');
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  p.on('download', (d) => d.cancel().catch(() => {}));
  const hint = () => p.evaluate(() => { const h = document.getElementById('dlRangeHint686'); return h ? (h.textContent || '').trim() : null; });
  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 60000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    const sizes = await p.evaluate(() => Array.from(document.querySelectorAll('#dlFmt option')).map((o) => o.textContent).join(' | '));
    assert.match(sizes, /~12 MB/, 'the card really does show the whole file size: ' + sizes);

    await p.evaluate(() => {
      const f = document.getElementById('dlFrom'), t = document.getElementById('dlTo');
      f.value = '0'; f.dispatchEvent(new Event('input', { bubbles: true }));
      t.value = '10'; t.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(400);
    const said = await hint();
    assert.ok(said, 'with a range set the card says the duration and sizes above are the whole file: ' + JSON.stringify(said));
    assert.match(said, /whole file/, 'and the sentence says whose numbers those are: ' + JSON.stringify(said));
    assert.match(said, /shorter/, 'and what the person gets instead: ' + JSON.stringify(said));

    await p.evaluate(() => {
      const f = document.getElementById('dlFrom'), t = document.getElementById('dlTo');
      f.value = ''; f.dispatchEvent(new Event('input', { bubbles: true }));
      t.value = ''; t.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(400);
    assert.equal(await hint(), '', 'and it goes away when the range does, because the numbers are the file again');
    await p.evaluate(() => {
      const f = document.getElementById('dlFrom'), t = document.getElementById('dlTo');
      f.value = '0'; f.dispatchEvent(new Event('input', { bubbles: true }));
      t.value = '10'; t.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await p.waitForTimeout(400);
    assert.ok(await hint(), 'and it comes back when the range does');
    console.log('ok - the card says the duration and sizes are the whole file while a range is set, and says nothing when it is not');
  } finally {
    await br.close().catch(() => {});
    srv.close();
  }
})().catch((e) => { console.error('FAIL ' + (e && e.message)); process.exit(1); });

// GUARD-BUDGET: 70 s - measured 20 s alone on this box (2026-12-24), against the 30 s default it would inherit otherwise. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13954 (downloader): the container a person picks is the container the server is asked to merge into.
//
// The server merged every separate-stream download into mp4 and nothing could ask for anything else, so a site that offers only
// a webm stream was pushed through a container it does not belong in. This drives the card against a stubbed API and holds
// three things:
//
//   1. the container row is on the card, offers the three containers the server accepts, and starts on MP4;
//   2. MP4 is the default in the request too - a download with the row untouched sends no merge field at all, which is what an
//      older app sends and what the server keeps as its default;
//   3. the container picked is the one in the request body, and it is a state a person can see (aria-pressed), not a one-off
//      click.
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

  const posted = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o) => ({ status: 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}'); posted.push(body);
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd' + posted.length }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720 }, { id: '251', ext: 'webm', kind: 'audio', abr: 128 }],
        subtitles: {}, audio: ['mp3'] } }));
    const m = url.pathname.match(/^\/tasks\/(d\d+)$/);
    if (m) return route.fulfill(json({ id: m[1], type: 'download', status: 'done', progress: 100, file: '/files/' + m[1],
      name: 'Fixture clip.mp4', container: 'mp4' }));
    if (/^\/files\/d\d+$/.test(url.pathname)) {
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="Fixture clip.mp4"' } });
    }
    return route.fulfill({ status: 404, body: '{}', headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' } });
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  const askFormats = async () => {
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
  };
  const merges = () => posted.filter((b) => b.type === 'download').map((b) => b.merge);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await askFormats();

    // 1. the row is there, it offers the three containers the server accepts, and it starts on MP4
    assert.equal(await p.locator('#dlMergeRow13954').count(), 1, 'the card offers a container');
    assert.equal(await p.locator('#dlMergeRow13954 [data-merge]').count(), 3, 'the three containers the server accepts');
    assert.equal(await p.getAttribute('#dlMergeChips13954 [data-merge="mp4"]', 'aria-pressed'), 'true', 'MP4 is the default');

    // 2. the default sends no merge field at all, which is exactly what an older app sends
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(merges(), [undefined], 'an untouched container sends no merge field');

    // 3. the container picked is a state a person can see, and the one the request carries
    await p.click('#dlMergeChips13954 [data-merge="webm"]');
    assert.equal(await p.getAttribute('#dlMergeChips13954 [data-merge="webm"]', 'aria-pressed'), 'true', 'the picked container says it is picked');
    assert.equal(await p.getAttribute('#dlMergeChips13954 [data-merge="mp4"]', 'aria-pressed'), 'false', 'and the old one does not');
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(merges().slice(-1), ['webm'], 'the container picked is the one the server is asked to merge into');

    console.log('PASS - the container choice reaches the request, and MP4 stays the default');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

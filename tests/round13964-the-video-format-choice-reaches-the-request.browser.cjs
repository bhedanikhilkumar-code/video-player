// GUARD-BUDGET: 60 s - measured 13 s alone on this box (2026-12-24), against the 30 s default it would inherit otherwise.
// Round 13964 (downloader): the video format a person picks is the video format the server is asked to make.
//
// Audio could be converted five ways and video zero, so the row had nothing to offer and the file came back in whatever container
// the site chose. This drives the card against a stubbed API and holds four things:
//
//   1. the row is there, offers "Keep as is" plus one chip per target the server reports, and starts on "Keep as is";
//   2. "Keep as is" sends no vformat field at all, which is exactly what an older app sends;
//   3. the chip picked is a state a person can see (aria-pressed) and is the one in the request body;
//   4. a server that reports fewer targets offers fewer chips - the list is the server's, not a fixed four on the page.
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

  let targets = ['mp4', 'mp4-small', 'webm', 'mkv'];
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
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }],
        subtitles: {}, audio: ['mp3'], video: targets } }));
    const m = url.pathname.match(/^\/tasks\/(d\d+)$/);
    if (m) return route.fulfill(json({ id: m[1], type: 'download', status: 'done', progress: 100, file: '/files/' + m[1],
      name: 'Fixture clip.mkv', container: 'mkv' }));
    if (/^\/files\/d\d+$/.test(url.pathname)) {
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'video/x-matroska', 'content-disposition': 'attachment; filename="Fixture clip.mkv"' } });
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
  const wished = () => posted.filter((b) => b.type === 'download').map((b) => b.vformat);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await askFormats();

    // 1. the row offers "Keep as is" plus one chip per reported target, and starts on "Keep as is"
    assert.equal(await p.locator('#dlVformatRow13964').isVisible(), true, 'the card offers a video format');
    assert.equal(await p.locator('#dlVformatChips13964 [data-vformat]').count(), 5, 'Keep as is plus the four targets the server reported');
    assert.equal(await p.getAttribute('#dlVformatChips13964 [data-vformat=""]', 'aria-pressed'), 'true', 'Keep as is is the default');

    // 2. the default sends nothing
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(wished(), [undefined], 'an untouched row sends no vformat field');

    // 3. the chip picked is the one in the request, and it is a state
    await p.click('#dlVformatChips13964 [data-vformat="webm"]');
    assert.equal(await p.getAttribute('#dlVformatChips13964 [data-vformat="webm"]', 'aria-pressed'), 'true', 'the picked format says it is picked');
    assert.equal(await p.getAttribute('#dlVformatChips13964 [data-vformat=""]', 'aria-pressed'), 'false', 'and Keep as is does not');
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(wished().slice(-1), ['webm'], 'the format picked is the one the server is asked to make');

    // 4. a server that reports fewer targets offers fewer chips
    targets = ['mp4', 'mkv'];
    await askFormats();
    assert.equal(await p.locator('#dlVformatChips13964 [data-vformat]').count(), 3, 'Keep as is plus the two targets this server reported');
    assert.equal(await p.locator('#dlVformatChips13964 [data-vformat="webm"]').count(), 0, 'a target the server does not report is not offered');

    console.log('PASS - the video format choice reaches the request, and the list is the server\'s');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

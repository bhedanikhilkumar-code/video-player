// GUARD-BUDGET: 85 s - measured 24 s alone on this box (2026-12-24), against the 30 s default it would inherit otherwise. Raised to 85 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13943 (downloader): the caption a person asks for is the caption the server is asked to embed.
//
// The card has listed a site's subtitle tracks since round 11952 and every one of them was a second file to fetch and keep in
// step. The server learned to embed a caption in round 13940; nothing on the page could ask it to, so nothing changed for a
// person. This drives the card against a stubbed API that reports two caption languages and holds four things:
//
//   1. the row appears only when the site's own answer carries a caption, and it starts off;
//   2. turning it on is a state a person can see (aria-pressed), and it is the state that decides the request;
//   3. the language picked is the language sent - the second pick is checked, not the first;
//   4. an answer that carries no caption leaves the row out entirely, so the choice is never offered where it cannot be kept.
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

  let captions = { en: [{ ext: 'vtt', url: 'https://fixture.example/en.vtt' }], hi: [{ ext: 'vtt', url: 'https://fixture.example/hi.vtt' }] };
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
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720 }], subtitles: captions, audio: ['mp3'] } }));
    const m = url.pathname.match(/^\/tasks\/(d\d+)$/);
    if (m) return route.fulfill(json({ id: m[1], type: 'download', status: 'done', progress: 100, file: '/files/' + m[1],
      name: 'Fixture clip.mp4', captions: Object.keys(captions).slice(0, 1) }));
    if (/^\/files\/d\d+$/.test(url.pathname)) {
      // the real server answers with Content-Disposition: attachment; without it the save link navigates the page away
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
  const captionBodies = () => posted.filter((b) => b.type === 'download').map((b) => b.subs);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await askFormats();

    // 1. the row is there, it starts off, and the languages are not offered until it is on
    assert.equal(await p.locator('#dlCapRow13943').count(), 1, 'a site with captions offers the choice');
    assert.equal(await p.getAttribute('#dlCapOn13943', 'aria-pressed'), 'false', 'the choice starts off');
    assert.equal(await p.locator('#dlCapRow13943 [data-cap]').count(), 2, 'both languages the site named are offered');
    assert.equal(await p.locator('#dlCapRow13943 [data-cap]').first().isVisible(), false, 'the language is not offered until captions are on');

    // 2. off means the request carries no captions at all
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(captionBodies(), [undefined], 'with the choice off, the download asks for no caption');

    // 3. on is a state a person can see, and the language picked is the language sent
    await p.click('#dlCapOn13943');
    assert.equal(await p.getAttribute('#dlCapOn13943', 'aria-pressed'), 'true', 'turning it on is a state, not a one-off click');
    assert.equal(await p.locator('#dlCapRow13943 [data-cap]').first().isVisible(), true, 'the languages appear once it is on');
    await p.click('#dlCapRow13943 [data-cap="hi"]');
    assert.equal(await p.getAttribute('#dlCapRow13943 [data-cap="hi"]', 'aria-pressed'), 'true', 'the picked language says it is picked');
    await p.click('#dlVideoBtn');
    await p.waitForFunction(() => document.getElementById('dlPlayBtn') && !document.getElementById('dlPlayBtn').hidden, null, { timeout: 20000 });
    assert.deepEqual(captionBodies().slice(-1), [['hi']], 'the language picked is the language the server is asked to embed');

    // 4. a site with no caption never offers the choice
    captions = {};
    await askFormats();
    assert.equal(await p.locator('#dlCapRow13943').count(), 0, 'no caption on the site means no choice that cannot be kept');
    console.log('PASS - the caption choice reaches the request, and only where the site has one');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

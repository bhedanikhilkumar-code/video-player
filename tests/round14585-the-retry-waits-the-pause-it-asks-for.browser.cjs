// GUARD-BUDGET: 120 s - the stub and two runs of the card, measured 15 s alone on this box (2026-12-26).
// Round 14585 (downloader): the card's own Retry waits the minute its sentence asks for.
//
// The server answers rate_limited with a sentence that tells the person to wait a minute ("The free server is asking for a pause. Wait a
// minute, then try again."), and the Retry chip under it posted the download again on the same tap - measured on this tree: posts
// ["info","download"] before the tap and ["info","download","download"] straight after it. The card asks for a pause and its own control
// ignores it.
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

  let posts = [], n = 0, failCode = 'rate_limited';
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      posts.push(b.type);
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd' + (++n) }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 30, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname.startsWith('/tasks/d')) return route.fulfill(json({ id: url.pathname.slice(7), type: 'download', status: 'error', progress: 0,
      error: { code: failCode, message: 'The free server is asking for a pause.' } }));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    // the guard's own clock: the card reads this for the pause it holds, so the case takes two seconds instead of a minute
    window.__vpRateHoldMs = 6000;
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  p.on('download', (d) => d.cancel().catch(() => {}));
  const chip = () => p.evaluate(() => { const b = document.getElementById('dlRetryBtn'); return b ? { hidden: b.hidden, disabled: !!b.disabled, aria: b.getAttribute('aria-disabled') } : null; });
  const errText = () => p.evaluate(() => { const e = document.getElementById('dlError'); return e ? e.textContent : ''; });

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(3000);

    const said = await errText();
    assert.match(said, /pause/i, 'the card asks for a pause: ' + JSON.stringify(said));
    const held = await chip();
    assert.ok(held && !held.hidden, 'the Retry chip is there: ' + JSON.stringify(held));
    assert.ok(held.disabled || held.aria === 'true', 'and it is held while the pause lasts: ' + JSON.stringify(held));

    const before = posts.length;
    await p.evaluate(() => { const b = document.getElementById('dlRetryBtn'); if (b) b.click(); });
    await p.waitForTimeout(600);
    assert.equal(posts.length, before, 'a tap during the pause sends nothing: ' + JSON.stringify(posts));

    await p.waitForTimeout(4200);
    const after = await chip();
    assert.ok(after && !after.disabled, 'and the chip comes back when the pause is over: ' + JSON.stringify(after));
    await p.evaluate(() => { const b = document.getElementById('dlRetryBtn'); if (b) b.click(); });
    await p.waitForTimeout(800);
    assert.ok(posts.length > before, 'a tap after the pause sends the download again: ' + JSON.stringify(posts));

    console.log('ok - a rate-limited card holds its Retry for the pause it asks for, then sends again');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// GUARD-BUDGET: 120 s - the stub and two runs of the queue, measured 13 s alone on this box (2026-12-26).
// Round 14487 (downloader): a queued download that asked for captions and got none says so.
//
// The server sends `captions` only when the request asked for subtitles, and an empty list means the site had none in the language
// picked (Round 13940). The card's single download has said that out loud since; a queued row said nothing. Measured on this tree with a
// queued download that asked for `subs: ["en"]` and answered `captions: []`: the only note was "Added to the queue.", and the row
// finished offering Save for a video saved without the caption the person picked.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const SAID = /no caption in that language/i;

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

  let answer = {}, n = 0, asked = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      if (b.type === 'download') asked.push(b);
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd' + (++n) }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: { en: [{ ext: 'vtt' }] }, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="x.mp4"' }, body: 'x' });
    if (url.pathname.startsWith('/tasks/d')) return route.fulfill(json(Object.assign({ id: url.pathname.slice(7), type: 'download' }, answer)));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-dl-caps', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  p.on('download', (d) => d.cancel().catch(() => {}));

  async function queueOneWithCaptions() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { window.__toasts = []; const o = window.toast; window.toast = function (m) { window.__toasts.push(String(m)); return o.apply(this, arguments); }; });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    const lang = await p.evaluate(() => {
      const s = document.getElementById('dlSubs'); if (!s) return null;
      const b = [...s.querySelectorAll('button')].filter((x) => x.id !== 'dlCapOn13943' && !/Include subtitles/i.test(x.textContent || ''))[0];
      if (b) b.click(); return b ? b.textContent.trim() : null;
    });
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(6000);
    return { lang: lang, toasts: await p.evaluate(() => window.__toasts) };
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    answer = { status: 'done', file: '/files/x.mp4', name: 'x.mp4', captions: [] };
    const none = await queueOneWithCaptions();
    assert.equal(none.lang, 'en', 'the caption language was picked: ' + JSON.stringify(none.lang));
    assert.ok(asked.length && Array.isArray(asked[0].subs) && asked[0].subs[0] === 'en', 'and it travelled with the request: ' + JSON.stringify(asked[0] || {}));
    assert.ok(none.toasts.some((t) => SAID.test(t)), 'the batch says the site had no caption in that language: ' + JSON.stringify(none.toasts));

    await p.evaluate(() => { try { localStorage.removeItem('vp-dl-task.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    answer = { status: 'done', file: '/files/x.mp4', name: 'x.mp4', captions: ['en'] };
    const got = await queueOneWithCaptions();
    assert.ok(!got.toasts.some((t) => SAID.test(t)), 'and says nothing when the caption did arrive: ' + JSON.stringify(got.toasts));

    console.log('ok - a queued download with no caption in the language picked says so, and one that got its caption says nothing');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

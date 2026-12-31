// GUARD-BUDGET: 125 s - the stub, one card download and one queue row, measured 35 s alone on this box (2026-12-25). Raised to 125 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14407 (downloader): when the server hands back another format, the card says so.
//
// A format a site has retired fails the whole download at the last step, so the server retries with the next one and marks the answer
// `used: "fallback"` (round 13235). The card is what turns that marker into words, and nobody had driven it: a person who picked a
// container or a quality and got something else must be told, on the card's own download and on a queue row alike, or the file is
// silently not the one they asked for.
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

  let n = 0;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd' + (++n) }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname.startsWith('/tasks/d')) {
      const id = url.pathname.slice(7);
      return route.fulfill(json({ id: id, type: 'download', status: 'done', progress: 100, name: 'fixture.webm',
        file: '/files/' + id, container: 'webm', used: 'fallback' }));
    }
    if (url.pathname.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/webm', 'content-disposition': 'attachment; filename="fixture.webm"', 'access-control-allow-origin': '*' }, body: 'stub' });
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  p.on('download', (d) => d.cancel().catch(() => {}));
  /* Round 15426 (guard hygiene, downloader lane): the card's note is a toast, so this reads the toast. A whole-page
     read found the words anywhere on the page and could not tell the card's note from a row's. */
  const bodyText = () => p.evaluate(() => { const t = document.getElementById('vpToast'); return t ? t.innerText : ''; });

  async function lookUp() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    await lookUp();
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForFunction(() => { const t = document.getElementById('vpToast'); return !!t && /not available/i.test(t.innerText); }, null, { timeout: 20000 }).catch(() => {});
    const cardSaid = await bodyText();
    assert.match(cardSaid, /not available/i, 'the card says the format was not available: ' + cardSaid.slice(0, 300));
    assert.match(cardSaid, /WEBM/, 'and names the format the file came as: ' + cardSaid.slice(0, 300));

    await lookUp();
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForFunction(() => !!document.querySelector('[data-qkind="fallback"]'), null, { timeout: 20000 }).catch(() => {});
    const marker = await p.evaluate(() => { const e = document.querySelector('[data-qkind="fallback"]'); return e ? e.textContent : ''; });
    assert.match(marker, /not available/i, 'the queue row says the format was not available: ' + JSON.stringify(marker));
    assert.match(marker, /WEBM/, 'and names the format it came as: ' + JSON.stringify(marker));

    console.log('ok - a file that came as another format is named on the card and on its queue row');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

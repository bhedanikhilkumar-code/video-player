// GUARD-BUDGET: 150 s - the stub and three runs of the card, measured 20 s alone on this box (2026-12-26).
// Round 14490 (downloader): the card and the queue say when the server is trimming.
//
// The server names its steps (phase: download, trim, convert) since Round 14419, and the card learned to say "Converting" for the last
// one. The trim between them still said "Downloading... 90%" - measured on this tree with a task answering running, progress 90, phase
// trim: the card read "Downloading... 90%" and a queued row read "Video - Fixture clipDownloading 90%". The step is its own sentence now,
// and a server that sends no phase keeps the line it had.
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

  let answer = {}, n = 0;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd' + (++n) }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4', 'webm'] } }));
    if (url.pathname.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="x.mp4"' }, body: 'x' });
    if (url.pathname.startsWith('/tasks/d')) return route.fulfill(json(Object.assign({ id: url.pathname.slice(7), type: 'download' }, answer)));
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
  const statusText = () => p.evaluate(() => { const e = document.getElementById('dlStatus'); return e ? e.textContent : ''; });
  const rowText = () => p.evaluate(() => { const q = document.getElementById('dlQ'); return q && q.querySelector('li') ? q.querySelector('li').textContent.replace(/\s+/g, ' ').trim() : ''; });

  async function openInfo() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
  }
  async function fresh() {
    await p.evaluate(() => { try { localStorage.removeItem('vp-dl-task.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    answer = { status: 'running', progress: 90, phase: 'trim' };
    await openInfo();
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(4000);
    const card = await statusText();
    assert.match(card, /Trimming/i, 'the card says it is trimming: ' + JSON.stringify(card));
    assert.ok(!/Downloading/i.test(card), 'and does not call it a download: ' + JSON.stringify(card));

    await fresh();
    answer = { status: 'running', progress: 90, phase: 'trim' };
    await openInfo();
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(5000);
    const row = await rowText();
    assert.match(row, /Trimming/i, 'the queue row says it is trimming: ' + JSON.stringify(row));
    assert.ok(!/Downloading 90/.test(row), 'and does not call it a download at 90%: ' + JSON.stringify(row));

    await fresh();
    answer = { status: 'running', progress: 40 };
    await openInfo();
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(4000);
    const old = await statusText();
    assert.match(old, /Downloading\.\.\. 40%/, 'a server with no phase keeps the line it had: ' + JSON.stringify(old));

    console.log('ok - trimming is said on the card and the row, and a server with no phase keeps "Downloading... 40%"');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

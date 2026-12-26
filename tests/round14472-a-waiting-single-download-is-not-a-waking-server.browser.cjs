// GUARD-BUDGET: 120 s - the stub and two runs of the card, measured 14 s alone on this box (2026-12-26).
// Round 14472 (downloader): a single download waiting behind other downloads is not told the server is waking.
//
// The server takes a fourth download into a line and answers status "queued" with how many are ahead (Round 13956 taught the queue's rows
// to say so). The card's own download never listened: the poll skipped progress while queued, so the waking line the card arms before the
// start request was never cleared and stayed on screen. Measured on this tree with a task answering queued, ahead 2: the status line read
// "Waking up the free server. This can take up to a minute, please wait." - about a server that had already answered.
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
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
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

  async function startSingle() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(7000);
    return statusText();
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    answer = { status: 'queued', progress: 0, ahead: 2 };
    const waiting = await startSingle();
    assert.match(waiting, /Waiting for a free slot/i, 'a queued download says it is waiting for a slot: ' + JSON.stringify(waiting));
    assert.match(waiting, /\b2\b/, 'and how many are ahead: ' + JSON.stringify(waiting));
    assert.ok(!/Waking/i.test(waiting), 'and does not call the server asleep: ' + JSON.stringify(waiting));

    // the card remembers the download it started, and a reload would resume it instead of starting the second case
    await p.evaluate(() => localStorage.removeItem('vp-dl-task.v1'));
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    answer = { status: 'running', progress: 40 };
    const running = await startSingle();
    assert.match(running, /Downloading\.\.\. 40%/, 'once it is running the card says its number: ' + JSON.stringify(running));

    console.log('ok - a queued download says "Waiting for a free slot: 2 ahead.", and a running one says "Downloading... 40%"');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

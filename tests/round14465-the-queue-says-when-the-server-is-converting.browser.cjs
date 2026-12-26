// GUARD-BUDGET: 120 s - the stub and two runs of the queue, measured 13 s alone on this box (2026-12-26).
// Round 14465 (downloader): the queue's rows say when the server is converting.
//
// Round 14419 took "Downloading 90%" off the card's status line while the server converted. The queue draws its rows from a number alone,
// so a batch row kept saying it: measured on this tree with a task answering phase convert at 90, the running row read "Downloading 90%"
// while the file was here and ffmpeg was working. The row now says the same sentence the card does, and a server with no phase keeps its
// number.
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
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4', 'webm'] } }));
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
  const rows = () => p.evaluate(() => { const q = document.getElementById('dlQ'); return q ? [...q.querySelectorAll('li')].map((e) => e.textContent.replace(/\s+/g, ' ').trim()) : []; });

  async function queueTwo() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.evaluate(() => { const c = [...document.querySelectorAll('button')].filter((e) => /webm/i.test(e.textContent || '')); if (c.length) c[0].click(); });
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(400);
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(5000);
    return rows();
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    answer = { status: 'running', progress: 90, phase: 'convert' };
    const converting = (await queueTwo())[0] || '';
    assert.match(converting, /Converting/i, 'the running row says it is converting: ' + JSON.stringify(converting));
    assert.ok(!/Downloading 90/.test(converting), 'and does not call it a download at 90%: ' + JSON.stringify(converting));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    answer = { status: 'running', progress: 40 };
    const downloading = (await queueTwo())[0] || '';
    assert.match(downloading, /Downloading 40%/, 'a server with no phase keeps the row\'s number: ' + JSON.stringify(downloading));

    console.log('ok - a converting row says "Converting", and a row on a server with no phase keeps "Downloading 40%"');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

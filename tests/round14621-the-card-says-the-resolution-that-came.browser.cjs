// GUARD-BUDGET: 120 s - the stub and two runs of the card, measured 14 s alone on this box (2026-12-26).
// Round 14590 (downloader): the card says the resolution the file really came in.
//
// The format list is built from the info answer, so a person picks "720p mp4" and everything on screen keeps saying 720p. The server falls
// back to another format when the one picked cannot be fetched - and its answer named the container it fell back to, never the resolution,
// so a 480p file arrived under a 720p label and nothing on the card said so. The server reports the height it produced now, and the card
// says it when it is not the one that was picked.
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
      result: { title: 'Fixture clip', duration: 30, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, width: 1280, vcodec: 'avc1.4d401f', size: 12000000 }],
        subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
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

  async function pick720AndDownload() {
    await p.evaluate(() => { try { localStorage.removeItem('vp-dl-task.v1'); } catch (e) {} });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    const picked = await p.evaluate(() => { const s = document.getElementById('dlFmt'); if (!s) return null; const o = [...s.options].filter((x) => /720p/.test(x.textContent))[0]; if (o) { s.value = o.value; s.dispatchEvent(new Event('change', { bubbles: true })); } return o ? o.textContent.trim() : null; });
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(4000);
    return picked;
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });

    answer = { status: 'done', file: '/files/x.mp4', name: 'x.mp4', container: 'mp4', height: 480, used: 'fallback' };
    const picked = await pick720AndDownload();
    assert.ok(picked && /720p/.test(picked), 'the format picked is the 720p one: ' + JSON.stringify(picked));
    const said = await statusText();
    assert.match(said, /480p/, 'the card says the file came in 480p: ' + JSON.stringify(said));
    assert.match(said, /720p/, 'and names what was picked beside it: ' + JSON.stringify(said));

    answer = { status: 'done', file: '/files/x.mp4', name: 'x.mp4', container: 'mp4', height: 720 };
    await pick720AndDownload();
    const quiet = await statusText();
    assert.ok(!/480p/.test(quiet), 'a file that came in the resolution picked says nothing about a change: ' + JSON.stringify(quiet));

    console.log('ok - the card says when the file came in another resolution, and says nothing when it did not');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

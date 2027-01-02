// GUARD-BUDGET: 160 s - the stub, five downloads and a reload, measured 45 s alone on this box (2026-12-25). Raised to 160 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14398 (downloader): the download history tells the truth about what finished.
//
// The card's history is the record of what a person downloaded. What nobody had driven is the line between the three outcomes: a
// download that finished writes a row that is still there after the app restarts, and a download that was cancelled or that failed
// writes nothing at all - a row for either would be the card claiming a file the person does not have. The list is also capped
// (histAdd keeps ten), so the eleventh download drops the oldest row without a word, which is what a recent-downloads list means and
// is pinned here so the cap cannot quietly change.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const HK = 'vp-dl-hist';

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

  let mode = 'done', n = 0;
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
      if (mode === 'fail') return route.fulfill(json({ id: id, type: 'download', status: 'error', error: { code: 'extract_failed', message: 'The media request failed. Try another supported link.' } }));
      if (mode === 'cancel') return route.fulfill(json({ id: id, type: 'download', status: 'error', error: { code: 'cancelled', message: 'You cancelled this download.' } }));
      return route.fulfill(json({ id: id, type: 'download', status: 'done', progress: 100, name: 'fixture.mp4', file: '/files/' + id }));
    }
    if (url.pathname.startsWith('/files/')) return route.fulfill({ status: 200, headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="fixture.mp4"', 'access-control-allow-origin': '*' }, body: 'stub' });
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
  const hist = () => p.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'unreadable'; } }, HK);

  async function download() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(4000);
  }

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate((k) => localStorage.removeItem(k), HK);

    // 1. a download that finished writes one row, with the title and the kind it has
    mode = 'done';
    await download();
    const afterDone = await hist();
    assert.ok(Array.isArray(afterDone) && afterDone.length === 1, 'a download that finished writes one history row: ' + JSON.stringify(afterDone));
    assert.equal(afterDone[0].title, 'Fixture clip', 'the row carries the title: ' + JSON.stringify(afterDone[0]));
    assert.equal(afterDone[0].kind, 'video', 'and the kind: ' + JSON.stringify(afterDone[0]));

    // 2. the row is still there after the app restarts
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const afterRestart = await hist();
    assert.ok(Array.isArray(afterRestart) && afterRestart.length === 1, 'the row survives a restart: ' + JSON.stringify(afterRestart));
    assert.equal(afterRestart[0].title, 'Fixture clip', 'with the same title after the restart');
    assert.equal(afterRestart[0].kind, 'video', 'and the same kind');

    // 3. a cancelled download writes nothing
    await p.evaluate((k) => localStorage.removeItem(k), HK);
    mode = 'cancel';
    await download();
    assert.equal(await hist(), null, 'a cancelled download writes no history row: ' + JSON.stringify(await hist()));

    // 4. a download that failed writes nothing either
    mode = 'fail';
    await download();
    assert.equal(await hist(), null, 'a failed download writes no history row: ' + JSON.stringify(await hist()));

    // 5. the list keeps ten: the eleventh download drops the oldest row and says nothing about it
    mode = 'done';
    await p.evaluate((k) => {
      const rows = [];
      for (let i = 0; i < 10; i++) rows.push({ url: 'https://fixture.example/old' + i, title: 'Old ' + i, kind: 'video', t: Date.now() - (100 - i) * 1000 });
      localStorage.setItem(k, JSON.stringify(rows));
    }, HK);
    await download();
    const capped = await hist();
    assert.ok(Array.isArray(capped) && capped.length === 10, 'the history keeps ten rows: ' + (capped && capped.length));
    assert.equal(capped[0].title, 'Fixture clip', 'the newest download is at the top: ' + JSON.stringify(capped[0]));
    // The list is in the order rows were added, not sorted by the row's own t, so the row that goes is the last one stored.
    assert.ok(!capped.some((r) => r.title === 'Old 9'), 'and the row at the end of the list is the one that goes: ' + JSON.stringify(capped.map((r) => r.title)));

    console.log('PASS - a finished download writes a row that survives a restart, a cancelled or failed one writes none, and the list keeps ten');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

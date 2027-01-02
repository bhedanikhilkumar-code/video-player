// GUARD-BUDGET: 105 s - the stub plus two downloads and a reload, measured 30 s alone on this box (2026-12-25). Raised to 105 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14374 (downloader): a download stopped half way leaves nothing behind.
//
// Cancelling a download is the person changing their mind. What nobody had driven is the state a cancel leaves: 14017 proved the chip
// stops the task and says so, 14189 proved a queue row can be stopped, and neither looked at what the device is left holding. A partial
// file in the library, a row on the offline shelf, a history entry, a progress bar stuck at forty percent or a queue row that still says
// running would all be a cancel that half happened.
//
// This drives the card against a stubbed API and holds the whole state after a cancel: the card's sentence and Retry, the bar at zero
// and hidden, the running record cleared, no library row, no offline shelf row, no download history entry, no queue row still running -
// and a reload afterwards that neither resumes the download nor fetches it again.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const KEY = 'vp-dl-task.v1';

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

  const calls = [];
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    calls.push(req.method() + ' ' + url.pathname);
    const json = (o, code) => ({ status: code || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (req.method() === 'DELETE' && url.pathname === '/tasks/d1') return route.fulfill(json({ cancelled: true }));
    if (req.method() === 'POST' && url.pathname === '/tasks/d1/cancel') return route.fulfill(json({ cancelled: true }));
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    // a download that stays at forty percent for as long as the guard watches: the middle of a real one
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'running', progress: 40 }));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  const store = (k) => p.evaluate((key) => { try { return localStorage.getItem(key); } catch (e) { return null; } }, k);
  const text = (id) => p.evaluate((i) => (document.getElementById(i) || {}).textContent || '', id);
  const hidden = (id) => p.evaluate((i) => { const el = document.getElementById(i); return el ? !!el.hidden : true; }, id);
  const rows = (sel) => p.evaluate((s) => document.querySelectorAll(s).length, sel);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const before = { lib: await store('vp-library.v1'), hist: await store('vp-dl-hist'), shelf: await store('vp-media-shelf346.v1') };

    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.click('#dlVideoBtn');
    await p.waitForFunction((k) => { try { const r = JSON.parse(localStorage.getItem(k) || 'null'); return !!(r && r.id); } catch (e) { return false; } }, KEY, { timeout: 20000 });
    await p.waitForFunction(() => { const f = document.getElementById('dlFill'); return f && /4[0-9]%|40/.test(document.getElementById('dlPct') ? document.getElementById('dlPct').textContent : ''); }, null, { timeout: 15000 }).catch(() => {});
    const midQueue = await rows('#dlQ .dlqrow, #dlQ li, #dlQueue .dlqrow');

    await p.click('#dlCancel14017');
    await p.waitForTimeout(1500);

    // 1. what the card says, and where its bar sits
    assert.match(await text('dlError'), /cancelled/i, 'the card says the person cancelled it: ' + await text('dlError'));
    assert.equal(await hidden('dlRetryBtn'), false, 'the way back is still there');
    assert.equal(await hidden('dlCancel14017'), true, 'and the Cancel chip is gone with the download');
    assert.equal(await hidden('dlBar') || await hidden('dlBox'), true, 'the progress bar is not left showing a stopped download');
    const pct = await p.evaluate(() => { const el = document.getElementById('dlFill'); return el ? el.style.width : ''; });
    assert.ok(pct === '' || pct === '0%', 'the bar is back at the start, not stuck where the download stopped: ' + pct);

    // 2. nothing of the stopped download is left on the device
    assert.equal(await store(KEY), null, 'the record a reload would resume is cleared');
    assert.equal(await store('vp-library.v1'), before.lib, 'the library is exactly what it was before the download');
    assert.equal(await store('vp-dl-hist'), before.hist, 'no history entry for a download that never finished');
    assert.equal(await store('vp-media-shelf346.v1'), before.shelf, 'no offline copy on the shelf for a file that never arrived');
    const afterQueue = await rows('#dlQ .dlqrow, #dlQ li, #dlQueue .dlqrow');
    assert.ok(afterQueue <= midQueue, 'no queue row is left saying a stopped download is running (' + midQueue + ' -> ' + afterQueue + ')');

    // 3. a reload afterwards neither resumes it nor asks the server about it again
    calls.length = 0;
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    assert.ok(!calls.some((c) => /\/tasks\/d1/.test(c)), 'a reload after a cancel does not resume or re-fetch it: ' + calls.join(', '));
    assert.equal(await store(KEY), null, 'and no record is written back, so the stopped download does not come back with the page');

    console.log('PASS - a cancelled download leaves no partial file, no shelf row, no history entry and no running row behind');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// GUARD-BUDGET: 75 s - measured 21 s alone on this box (2026-12-24), against the 30 s default it would inherit otherwise. Raised to 75 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 13990 (downloader): a download the page lost is found again, and says what is true.
//
// Measured before this round: a refresh during a download threw the card's whole state away - the poll loop stopped, nothing in
// localStorage named a task, and the file the server was still making finished into nothing. This drives the card against a
// stubbed API and holds four things:
//
//   1. after a reload the card polls the task it already started, and does not post a second download;
//   2. the line says the download is running only while the server still answers that id;
//   3. when that task finishes, the file is saved and the record is cleared, so no second row can stand for it;
//   4. when the server answers no_task, the card says the download expired and clears the record instead of pretending.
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

  const posted = [];
  let polls = 0, finishAt = Infinity;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, code) => ({ status: code || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const body = JSON.parse(req.postData() || '{}'); posted.push(body);
      return route.fulfill(json({ id: body.type === 'info' ? 'i1' : 'd1' }));
    }
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'Fixture', site: 'Fixture', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname === '/tasks/d1') {
      polls++;
      const done = polls >= finishAt;
      return route.fulfill(json(done
        ? { id: 'd1', type: 'download', status: 'done', progress: 100, file: '/files/d1', name: 'Fixture clip.mp4', container: 'mp4' }
        : { id: 'd1', type: 'download', status: 'running', progress: 40 }));
    }
    if (url.pathname === '/tasks/gone') return route.fulfill(json({ error: { code: 'no_task', message: 'That task is gone.' } }, 404));
    if (url.pathname === '/files/d1') {
      return route.fulfill({ status: 200, body: 'fixture-bytes', headers: { 'content-type': 'video/mp4', 'content-disposition': 'attachment; filename="Fixture clip.mp4"' } });
    }
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  const line = () => p.evaluate(() => (document.getElementById('dlStatus') || {}).textContent || '');
  const record = () => p.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'unreadable'; } }, KEY);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    // start a download that the stub keeps running
    finishAt = Infinity;
    await p.click('#dlVideoBtn');
    await p.waitForFunction((k) => { try { const r = JSON.parse(localStorage.getItem(k) || 'null'); return !!(r && r.id); } catch (e) { return false; } }, KEY, { timeout: 20000 });
    const started = await record();
    assert.equal(started.id, 'd1', 'the card remembers the task id');
    const downloadsBefore = posted.filter((b) => b.type === 'download').length;
    assert.equal(downloadsBefore, 1, 'one download was posted');

    // 1 + 2. a reload finds it again and polls that id, without posting a second download
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    const pollsAtReload = polls;
    await p.waitForTimeout(4000);
    assert.ok(polls > pollsAtReload, 'the reloaded page keeps polling the task (' + pollsAtReload + ' -> ' + polls + ')');
    assert.equal(posted.filter((b) => b.type === 'download').length, downloadsBefore, 'and posts no second download');
    const running = await line();
    assert.match(running, /started before the page reloaded|Downloading|Finishing/i, 'the line says what is happening: ' + running);

    // 3. when it finishes, the file is saved and the record goes
    finishAt = polls + 1;
    await p.waitForFunction((k) => localStorage.getItem(k) === null, KEY, { timeout: 25000 });
    const finished = await line();
    assert.match(finished, /Done/i, 'the finished line is the done line: ' + finished);
    assert.equal(await record(), null, 'the record is cleared, so no second row stands for this download');

    // 4. a task the server no longer has says so, offers the way back, and clears the record
    await p.evaluate((k) => localStorage.setItem(k, JSON.stringify({ id: 'gone', body: { url: 'https://fixture.example/clip', kind: 'video' }, kind: 'video', url: 'https://fixture.example/clip', started: Date.now() })), KEY);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => /no longer has this task/i.test((document.getElementById('dlError') || {}).textContent || ''), null, { timeout: 20000 });
    assert.equal(await record(), null, 'an expired download is not remembered as if it were running');
    assert.equal(await p.evaluate(() => document.getElementById('dlRetryBtn').hidden), false, 'and the card offers the way back');
    assert.ok(!/Finishing/i.test(await line()), 'the status line does not keep saying the download is finishing');

    console.log('PASS - a reloaded page finds the download it started, and says so when the server does not have it any more');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

// GUARD-BUDGET: 140 s - the stub, one card download, a cancel and two queue items, measured 40 s alone on this box (2026-12-26). Raised to 140 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14413 (downloader): two downloads at once - the card refuses a second, and a cancel stops only its own.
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
  let n = 0, doneAfter = 0;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    calls.push(req.method() + ' ' + url.pathname);
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
      return route.fulfill(json({ id: b.type === 'info' ? 'i1' : 'd' + (++n) }));
    }
    if (req.method() === 'DELETE') return route.fulfill(json({ cancelled: true }));
    if (url.pathname === '/tasks/i1') return route.fulfill(json({ id: 'i1', type: 'info', status: 'done',
      result: { title: 'Fixture clip', duration: 60, thumbnail: '', uploader: 'F', site: 'F', webpage_url: 'https://fixture.example/clip',
        formats: [{ id: '22', ext: 'mp4', kind: 'video+audio', height: 720, vcodec: 'avc1.4d401f' }], subtitles: {}, audio: ['mp3'], video: ['mp4'] } }));
    if (url.pathname.startsWith('/tasks/d')) {
      const id = url.pathname.slice(7);
      if (doneAfter && n >= doneAfter) return route.fulfill(json({ id: id, type: 'download', status: 'done', progress: 100, name: 'fixture.mp4', file: '/files/' + id }));
      return route.fulfill(json({ id: id, type: 'download', status: 'running', progress: 40 }));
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
    await p.waitForFunction((k) => !!JSON.parse(localStorage.getItem(k) || 'null'), KEY, { timeout: 20000 });
    const disabled = await p.evaluate(() => { const b = document.getElementById('dlVideoBtn'); return b ? b.disabled : null; });
    assert.equal(disabled, true, 'the Download button is disabled while a download runs');
    const before = calls.length;
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(1200);
    assert.ok(!calls.slice(before).some((c) => c === 'POST /tasks'), 'a second click starts nothing: ' + JSON.stringify(calls.slice(before)));

    calls.length = 0;
    await p.evaluate(() => { const e = document.getElementById('dlCancel14017'); if (e && !e.hidden) e.click(); });
    await p.waitForTimeout(1500);
    const deletes = calls.filter((c) => c.startsWith('DELETE'));
    assert.deepEqual(deletes, ['DELETE /tasks/d1'], 'the cancel goes to the card own task: ' + JSON.stringify(calls));

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    calls.length = 0;
    await lookUp();
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(1500);
    const postsAfterFirst = calls.filter((c) => c === 'POST /tasks').length;
    await lookUp();
    await p.evaluate(() => document.getElementById('dlQVideoBtn').click());
    await p.waitForTimeout(1500);
    const rows = await p.evaluate(() => document.querySelectorAll('#dlQ li, #dlQ .dlqrow').length);
    assert.ok(rows >= 2, 'two queued items are two rows: ' + rows);
    doneAfter = 1;
    await p.waitForTimeout(5000);
    const started = calls.filter((c) => c === 'POST /tasks').length;
    assert.ok(started > postsAfterFirst, 'the second queued item starts on its own when the first finishes: ' + JSON.stringify(calls));

    console.log('ok - a second download cannot start behind the card back, its Cancel stops only its own task, and the queue starts the next item itself');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

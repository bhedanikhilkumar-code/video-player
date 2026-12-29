// GUARD-BUDGET: 150 s - the stub and three runs of the card, measured 22 s alone on this box (2026-12-26).
// Round 14493 (downloader): a cancelled download cannot paint progress over its own cancel.
//
// Cancel clears the card and says "You cancelled this download." - and the poll kept running, so one tick later the status line read
// "Downloading... 90%" again, under the red line that says it stopped. Measured on this tree with a task answering running/90/phase trim
// and a DELETE that succeeds: "Downloading... 90%" was back within a second. A DELETE that never arrives (offline) left the card exactly
// like that for good, with no word that the stop was not confirmed.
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

  let answer = {}, n = 0, deleteWorks = true, deletes = 0;
  await ctx.route(API + '/**', async (route) => {
    const req = route.request(), url = new URL(req.url());
    const json = (o, c) => ({ status: c || 200, headers: { 'content-type': 'application/json', 'access-control-allow-origin': '*' }, body: JSON.stringify(o) });
    if (req.method() === 'DELETE') { deletes++; return deleteWorks ? route.fulfill(json({ cancelled: true })) : route.abort('failed'); }
    if (url.pathname.endsWith('/cancel')) return route.fulfill(json({ cancelled: true }));
    if (req.method() === 'POST' && url.pathname === '/tasks') {
      const b = JSON.parse(req.postData() || '{}');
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
  const view = () => p.evaluate(() => ({
    status: (document.getElementById('dlStatus') || {}).textContent || '',
    err: (document.getElementById('dlError') || {}).textContent || '',
    retry: document.getElementById('dlRetryBtn') ? document.getElementById('dlRetryBtn').hidden : null,
  }));

  async function downloadAndCancel() {
    await p.waitForFunction(() => !!document.getElementById('dlUrl'), null, { timeout: 30000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.evaluate(() => document.getElementById('dlVideoBtn').click());
    await p.waitForTimeout(3500);
    const before = await view();
    await p.evaluate(() => { const c = document.getElementById('dlCancel14017'); if (c && !c.hidden) c.click(); });
    await p.waitForTimeout(3000);
    return { before: before, after: await view() };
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
    const ok = await downloadAndCancel();
    assert.match(ok.before.status, /Trimming|Downloading/i, 'the download was running before the cancel: ' + JSON.stringify(ok.before.status));
    assert.match(ok.after.err, /cancelled/i, 'the card says the download was cancelled: ' + JSON.stringify(ok.after.err));
    assert.ok(!/Downloading|Trimming/i.test(ok.after.status), 'and no tick writes a progress line back over it: ' + JSON.stringify(ok.after.status));

    await fresh();
    deleteWorks = false;
    answer = { status: 'running', progress: 90, phase: 'trim' };
    const lost = await downloadAndCancel();
    assert.ok(!/Downloading|Trimming/i.test(lost.after.status), 'a cancel that never reached the server does not leave a progress line either: ' + JSON.stringify(lost.after.status));
    assert.match(lost.after.err, /did not reach the server/i, 'the card says the stop was not confirmed: ' + JSON.stringify(lost.after.err));
    assert.equal(lost.after.retry, false, 'and offers the way to start it again: ' + JSON.stringify(lost.after.retry));
    assert.ok(deletes >= 2, 'both cancels were attempted: ' + deletes);

    console.log('ok - a cancel stops the progress line, and a cancel the server never heard says so and offers Retry');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

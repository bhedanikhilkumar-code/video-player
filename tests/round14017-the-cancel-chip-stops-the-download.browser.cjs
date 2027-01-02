// GUARD-BUDGET: 70 s - measured 20 s alone on this box (2026-12-25), against the 30 s default it would inherit otherwise. Raised to 70 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Round 14017 (downloader): a download can be stopped, and stopping it is the person's choice.
//
// Measured before this round: there was no way to stop a download at all - the card could start one and watch it, and a download
// the server had lost or a site had stalled left a bar that never moved with no button that ended it. This drives the card against
// a stubbed API and holds two things:
//
//   1. the Cancel chip is there while a download runs; tapping it sends the DELETE, clears the record the reload would have used,
//      and leaves the card saying the person cancelled it with the Retry chip - not the sentence about the server restarting;
//   2. a reload with no Cancel sends no DELETE and leaves the record alone, so the download a person did not stop is still there
//      to be resumed. That is the half that keeps this round from undoing the one before it.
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
    if (url.pathname === '/tasks/d1') return route.fulfill(json({ id: 'd1', type: 'download', status: 'running', progress: 40 }));
    return route.fulfill(json({}, 404));
  });
  await ctx.addInitScript(() => {
    if (location.hostname !== '127.0.0.1') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', lowFxHinted: true }));
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  const record = () => p.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return 'unreadable'; } }, KEY);
  const text = (id) => p.evaluate((i) => (document.getElementById(i) || {}).textContent || '', id);
  const hidden = (id) => p.evaluate((i) => { const el = document.getElementById(i); return el ? !!el.hidden : true; }, id);

  try {
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.evaluate(() => document.getElementById('dlInfoBtn').click());
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });

    // 1. a download that keeps running, and the chip that stops it
    await p.click('#dlVideoBtn');
    await p.waitForFunction((k) => { try { const r = JSON.parse(localStorage.getItem(k) || 'null'); return !!(r && r.id); } catch (e) { return false; } }, KEY, { timeout: 20000 });
    assert.equal(await hidden('dlCancel14017'), false, 'the Cancel chip is there while a download runs');

    await p.click('#dlCancel14017');
    await p.waitForTimeout(1200);
    assert.ok(calls.includes('DELETE /tasks/d1'), 'the cancel reached the server (' + calls.join(', ') + ')');
    assert.equal(await record(), null, 'and the record the reload would have used is gone');
    assert.match(await text('dlError'), /cancelled/i, 'the card says the person cancelled it: ' + await text('dlError'));
    assert.ok(!/restarted/i.test(await text('dlError')), 'and does not blame the free server for restarting');
    assert.equal(await hidden('dlRetryBtn'), false, 'the way back is still there');

    // 2. a reload with no Cancel: nothing is sent to the server, and the record survives for the resume
    calls.length = 0;
    await p.evaluate(() => { const el = document.getElementById('dlUrl'); el.value = 'https://fixture.example/clip'; el.dispatchEvent(new Event('input', { bubbles: true })); });
    await p.click('#dlInfoBtn');
    await p.waitForFunction(() => { const b = document.getElementById('dlBox'); return b && !b.hidden; }, null, { timeout: 20000 });
    await p.click('#dlVideoBtn');
    await p.waitForFunction((k) => { try { const r = JSON.parse(localStorage.getItem(k) || 'null'); return !!(r && r.id); } catch (e) { return false; } }, KEY, { timeout: 20000 });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForTimeout(2500);
    assert.ok(!calls.some((c) => /^(DELETE|POST) \/tasks\/d1/.test(c)), 'a plain reload sends no cancel (' + calls.join(', ') + ')');
    const kept = await record();
    assert.ok(kept && kept.id === 'd1', 'and the download is still recorded, so the reloaded page resumes it');

    console.log('PASS - the Cancel chip stops a download and says so, and a plain reload leaves it running');
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.stack || e); process.exit(1); });

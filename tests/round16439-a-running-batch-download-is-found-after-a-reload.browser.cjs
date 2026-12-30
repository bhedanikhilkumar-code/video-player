// Guard (red-first): a batch download that was running is found again after a reload.
//
// The queue starts its rows through its own runTask path, which never wrote the record round 13990 added for exactly this case
// (vp-dl-task.v1). A page reloaded while a batch row was downloading therefore came back with every row "Waiting", the running
// row's task id gone, and the server still working on it - the card neither found it again nor said it was lost.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0;
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = null; try { body = route.request().postDataJSON(); } catch (e) {}
        seq++;
        if (body && body.type === 'info') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + seq }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    // premise: one row is downloading before the reload
    await p.waitForFunction(() => /Downloading \d+%/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 20000 });
    const before = await p.evaluate(() => ({ rec: localStorage.getItem('vp-dl-task.v1'), rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 40)) }));
    assert.ok(before.rec, 'premise: the running batch row left a record a reloaded page could find (' + JSON.stringify(before) + ')');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(4000);
    const after = await p.evaluate(() => ({
      rec: localStorage.getItem('vp-dl-task.v1'),
      rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 60)),
      status: (document.getElementById('dlStatus') || {}).textContent || '',
      err: (document.getElementById('dlError') || {}).textContent || '',
    }));
    /* The card's own words for it: the row it found again is polled and the status line says so ("Finishing the download you
       started before the page reloaded..."), or the row itself reads Downloading N%. */
    const found = /started before the page reloaded/i.test(after.status) || /Downloading/.test(after.status) || after.rows.some((t) => /Downloading \d+%/.test(t));
    const saidLost = /lost|start it again|no longer|expired/i.test(after.status + ' ' + after.err);
    assert.ok(found || saidLost, 'the reloaded card finds the running row again or says it was lost: ' + JSON.stringify(after));
    console.log('PASS a batch download that was running is found again after a reload (or the card says it was lost)');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

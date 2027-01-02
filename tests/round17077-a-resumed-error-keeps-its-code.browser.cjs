// Guard (red-first): a download the reloaded page is finishing, whose task comes back with the server's code for a link it will
// not fetch, says what the server said and offers what the app's own retry rule offers for that code - not "did not finish, tap
// Retry", which is both vaguer than the app can be and, for a link-level code, a retry that cannot work.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const ONE = 'https://vimeo.com/12345';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const st = { failed: false };
    await ctx.route('**/*', async (route) => {
      const u = route.request().url(); if (u.startsWith(origin)) return route.continue();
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
      if (/^\/tasks\/d\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(st.failed ? { status: 'error', progress: 0, error: 'site_blocked' } : { status: 'running', progress: 40 }) });
      if (p.startsWith('/files/x')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ID3' });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill(ONE);
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(() => { try { const r = JSON.parse(localStorage.getItem('vp-dl-task.v1') || 'null'); return !!(r && r.id); } catch (e) { return false; } }, null, { timeout: 20000 });
    const rec = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-dl-task.v1') || 'null'));
    assert.ok(rec && rec.id, 'premise: the running download left a record (' + JSON.stringify(rec) + ')');
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForFunction(() => /Finishing the download you started/i.test((document.getElementById('dlStatus') || {}).textContent || ''), null, { timeout: 20000 });
    st.failed = true;
    await p.waitForFunction(() => ((document.getElementById('dlError') || {}).textContent || '').trim().length > 0, null, { timeout: 20000 });
    const err = await p.evaluate(() => (document.getElementById('dlError') || {}).textContent || '');
    assert.match(err, /This site blocked the free server/, 'the card says what the server said (site_blocked): ' + JSON.stringify(err));
    assert.doesNotMatch(err, /did not finish/i, 'and it does not fall back to "did not finish" for a code it knows: ' + JSON.stringify(err));
    console.log('PASS a resumed download that failed for its link keeps that code');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

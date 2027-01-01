// Guard (red-first): a queued row whose task comes back with an error code the app already has a sentence for says that sentence.
// The server sends the code as a plain string (`error: "site_blocked"`), and the queue's poll hands that string on as the
// rejection, so the row reads `e.code` on a string, finds nothing, and says "the free server did not say why" - while the app
// holds "This site blocked the free server (common with Vimeo and Facebook). Try another site." for exactly that code.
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
    let seq = 0, dl = 0;
    await ctx.route('**/*', async (route) => {
      const u = route.request().url(); if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = null; try { body = route.request().postDataJSON(); } catch (e) {}
        if (body && body.type === 'info') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) }); }
        dl++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + dl }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', progress: 0, error: 'site_blocked' }) });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://vimeo.com/12345');
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(() => /failed|blocked|did not/i.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 25000 });
    const row = await p.evaluate(() => { const l = document.querySelector('#dlQ li'); return (l ? l.textContent : '').replace(/\s+/g, ' ').trim(); });
    assert.match(row, /This site blocked the free server/, 'the row says what the server said (site_blocked): ' + JSON.stringify(row));
    assert.doesNotMatch(row, /did not say why/, 'and it does not claim the server said nothing: ' + JSON.stringify(row));
    console.log('PASS a queued row keeps the error code the server sent');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

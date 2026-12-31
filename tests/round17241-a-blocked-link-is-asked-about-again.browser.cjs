// Guard (red-first): a queued row that failed for its LINK (site_blocked) says "This site blocked the free server ... Try another
// site." - and pressing Retry failed used to post that same link to the downloader again. The app's own retry rule already knows a
// link-level code is a link to ask about again, not a download to retry; the row's Retry now does that, and the bulk chip leaves
// those rows out of the re-download it starts.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';
const BLOCKED = 'https://vimeo.com/111', FINE = 'https://vimeo.com/222';

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0, dl = 0; const mode = {}; const posts = [];
    await ctx.route('**/*', async (route) => {
      const u = route.request().url(); if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        let body = null; try { body = route.request().postDataJSON(); } catch (e) {}
        posts.push(body);
        if (body && body.type === 'info') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'i' + seq }) }); }
        dl++; mode['d' + dl] = (dl === 1 ? 'blocked' : 'ok');
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + dl }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) { const id = p.split('/').pop();
        if (mode[id] === 'blocked') return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'error', progress: 0, error: 'site_blocked' }) });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, file: '/files/x', name: 'x.mp3' }) }); }
      if (p.startsWith('/files/x')) return route.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'ID3' });
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill(BLOCKED + '\n' + FINE);
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(9000);
    const before = await p.evaluate(() => ({ rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90)) }));
    assert.ok(before.rows.some((t) => /This site blocked the free server/.test(t)), 'premise: a row says the site blocked the free server: ' + JSON.stringify(before.rows));

    posts.length = 0;
    await p.evaluate(() => { const b = document.getElementById('dlQRetry'); if (b && !b.hidden) b.click(); });
    await p.waitForTimeout(6000);
    const downloads = posts.filter((x) => x && x.type === 'download').map((x) => x.url);
    const infos = posts.filter((x) => x && x.type === 'info').map((x) => x.url);
    assert.equal(downloads.filter((u) => u === BLOCKED).length, 0, 'a link the app just said is blocked is not posted to the downloader again: ' + JSON.stringify(downloads));
    assert.ok(infos.indexOf(BLOCKED) >= 0, 'it is asked about again instead: ' + JSON.stringify(infos));
    console.log('PASS a blocked link is asked about again, not downloaded again');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

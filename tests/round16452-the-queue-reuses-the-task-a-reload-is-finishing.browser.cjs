// Guard (red-first): the queue reuses the task the reloaded page is already finishing, instead of starting a second one.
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
    let seq = 0; const starts = []; const polls = [];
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
        starts.push(body && body.url);
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'd' + seq }) });
      }
      if (/^\/tasks\/i\d+$/.test(p)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Track', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp3' }) });
      if (/^\/tasks\/d\d+$/.test(p)) { polls.push(p); return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 40 }) }); }
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two\nhttps://soundcloud.com/three');
    await p.locator('#dlQAllBtn').click();
    await p.waitForFunction(() => /Downloading \d+%/.test((document.getElementById('dlQ') || {}).textContent || ''), null, { timeout: 20000 });
    await p.waitForFunction(() => { try { const r = JSON.parse(localStorage.getItem('vp-dl-task.v1') || 'null'); return !!(r && r.id); } catch (e) { return false; } }, null, { timeout: 15000 });
    const rec = JSON.parse(await p.evaluate(() => localStorage.getItem('vp-dl-task.v1') || 'null'));
    assert.ok(rec && rec.id, 'premise: the running row left a record (' + JSON.stringify(rec) + ')');

    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(3000);
    const before = await p.evaluate(() => ({
      status: (document.getElementById('dlStatus') || {}).textContent || '',
      rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 50)),
      startHidden: document.getElementById('dlQStart').hidden,
    }));
    assert.equal(before.startHidden, false, 'premise: the reloaded card offers Start downloads (' + JSON.stringify(before) + ')');
    starts.length = 0; polls.length = 0;

    await p.evaluate(() => { const b = document.getElementById('dlQStart'); b.click(); });
    await p.waitForTimeout(3500);
    const after = await p.evaluate(() => ({
      rows: Array.from(document.querySelectorAll('#dlQ li')).map((l) => (l.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 160)),
      status: (document.getElementById('dlStatus') || {}).textContent || '',
    }));
    assert.deepEqual(starts, [], 'no second start is posted for the link the card is already finishing: ' + JSON.stringify(starts));
    assert.ok(polls.some((x) => x === '/tasks/' + rec.id), 'the same task is polled on: ' + JSON.stringify(polls.slice(0, 5)) + ' wanted /tasks/' + rec.id);
    assert.ok(after.rows.some((t) => /Finishing the download you started/i.test(t)), 'and the row says it is finishing that download: ' + JSON.stringify(after.rows));
    console.log('PASS the queue reuses the resumed task instead of starting a second one');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

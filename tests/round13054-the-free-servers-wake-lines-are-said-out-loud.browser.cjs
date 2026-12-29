// GUARD-BUDGET: 255 s - it holds the start request open for 62 s so the row outlives its 60 s timer, and the two Raised to 255 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// timers it waits out cannot be shortened without measuring nothing; measured 72.4 s alone on this box 2026-12-20
// Round 13054 (w16): the free server's wake lines are said out loud.
//
// Round 10160 put two lines on the queue row so a person is not left with "Downloading 0%" while a cold free server wakes:
// "Waking up the free server. This can take up to a minute, please wait." at six seconds and "Still waking the free server
// - this is taking longer than a minute." at sixty. Both were written only into the row's own text, so a person who cannot
// see the list was left with exactly the silence those lines exist to break.
//
// The guard holds the start request for sixty-two seconds against w8's stub, which keeps the row in its running state past
// both timers, and requires the queue's region to carry each sentence once it appears. No percentage, no progress.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const API = 'https://vp-downloader.onrender.com';

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    let seq = 0; const polls = {};
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      if (!u.startsWith(API)) return route.abort();
      const p = u.slice(API.length).split('?')[0];
      if (p === '/health') return route.fulfill({ status: 200, body: 'ok' });
      if (p === '/tasks' && route.request().method() === 'POST') {
        await new Promise((res) => setTimeout(res, 62000));
        seq++;
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) });
      }
      // the first row's file is gone; the second row's request is refused outright
      if (p.startsWith('/files/')) {
        if (p.indexOf('t1') >= 0) return route.fulfill({ status: 404, body: '' });
        return route.abort();
      }
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        let body;
        body = { status: 'running', progress: 0 };
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });
      }
      return route.fulfill({ status: 404, body: '{}' });
    });
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);

    await p.evaluate(() => {
      window.__said = [];
      const isOurs = (n) => n && n.nodeType === 1 && n.id === 'dlQSr';
      new MutationObserver((records) => {
        for (const rec of records) {
          const target = rec.target.nodeType === 1 ? rec.target : rec.target.parentElement;
          const added = [...(rec.addedNodes || [])].some(isOurs);
          if (!added && !isOurs(target)) continue;
          const el = document.getElementById('dlQSr');
          const text = el ? (el.textContent || '').trim() : '';
          const last = window.__said[window.__said.length - 1];
          if (last && last === text) continue;
          window.__said.push(text);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });

    await p.locator('#dlUrl').fill('https://soundcloud.com/one');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(62500);

    const texts = await p.evaluate(() => window.__said);
    console.log('region said: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /Waking up the free server/i.test(t)), 'the promise is said while the server wakes: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /Still waking the free server/i.test(t)), 'and the minute-later line is said too: ' + JSON.stringify(texts));
    assert.ok(!texts.some((t) => /%/.test(t)), 'and no percentage is ever said: ' + JSON.stringify(texts));
    console.log('PASS the free server\'s wake lines are said out loud');
    
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

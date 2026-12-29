// Round 13048 (w16): the save link's own states are said out loud.
//
// The queue has spoken its row states since 12974, but not the save link's. A person taps Save and the app checks the
// file: while it looks, and when the answer is that the file is gone or that the app cannot look at all, the only place
// that said so was the row's own text. Measured on the landed tree, the queue's region said nothing at either outcome.
//
// Three states and no progress: the check starting, the file being gone, and the app not being able to look. The guard
// drives both outcomes against w8's stub - a 404 for the file that is gone, a refused request for the one the app cannot
// see - and requires the region to carry each sentence.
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
      if (p === '/tasks' && route.request().method() === 'POST') { seq++; return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 't' + seq }) }); }
      // the first row's file is gone; the second row's request is refused outright
      if (p.startsWith('/files/')) {
        if (p.indexOf('t1') >= 0) return route.fulfill({ status: 404, body: '' });
        return route.abort();
      }
      const m = /^\/tasks\/(t\d+)$/.exec(p);
      if (m) {
        const id = m[1]; polls[id] = (polls[id] || 0) + 1; const n = polls[id];
        let body;
        if (id === 't1') body = n <= 1 ? { status: 'running', progress: 50 } : { status: 'done', progress: 100, file: '/files/t1', name: 'one.mp3' };
        else body = n <= 2 ? { status: 'running', progress: 50 } : { status: 'done', progress: 100, file: '/files/t2', name: 'two.mp3' };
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

    await p.locator('#dlUrl').fill('https://soundcloud.com/one\nhttps://soundcloud.com/two');
    await p.locator('#dlQAllBtn').click();
    await p.waitForTimeout(6000);
    // tap Save on the first finished row: its file answers 404, so the link is gone
    await p.evaluate(() => { const a = document.querySelector('#dlQ li a[data-qkind="save"]'); if (a) a.click(); });
    await p.waitForTimeout(3000);
    // and on the second: the request is refused, so the app cannot look at all
    await p.evaluate(() => { const li = document.querySelectorAll('#dlQ li')[1]; const a = li && li.querySelector('a[data-qkind="save"]'); if (a) a.click(); });
    await p.waitForTimeout(3000);

    const texts = await p.evaluate(() => window.__said);
    console.log('region said: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /Checking Save link/i.test(t)), 'the check itself is said: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /no longer available/i.test(t)), 'the file that is gone is said: ' + JSON.stringify(texts));
    assert.ok(texts.some((t) => /cannot look at the file/i.test(t)), 'the file the app cannot look at is said: ' + JSON.stringify(texts));
    assert.ok(!texts.some((t) => /%/.test(t)), 'and no percentage is ever said: ' + JSON.stringify(texts));
    console.log('PASS the save link says its check, its gone file and its refused look');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

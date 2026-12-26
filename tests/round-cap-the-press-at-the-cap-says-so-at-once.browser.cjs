// At the queue's cap the batch press must say so at once, not spend a lookup and thirty seconds of silence first.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const CAP = 20; // DL_CAP in this bundle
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
  let lookups = 0;
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => {
      const url = r.request().url();
      if (url.startsWith(origin)) return r.continue();
      if (/\/tasks/.test(url)) { lookups++; return; } // never answers
      return r.abort();
    });
    await ctx.addInitScript((cap) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
      const rows = [];
      for (let i = 0; i < cap; i++) rows.push({ body: { type: 'download', url: 'https://vimeo.com/' + (100000000 + i), kind: 'video' }, title: 'Row ' + (i + 1) });
      localStorage.setItem('vp-dl-queue.v1', JSON.stringify(rows));
    }, CAP);
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    const rowsBefore = await p.evaluate(() => document.querySelectorAll('#dlQ li').length);
    assert.equal(rowsBefore, CAP, 'the queue is seeded at its cap: ' + rowsBefore);
    const lookupsBefore = lookups;
    await p.evaluate(() => {
      const u = document.getElementById('dlUrl');
      u.value = 'https://vimeo.com/999999999';
      u.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('dlQAllBtn').click();
    });
    await p.evaluate(() => new Promise((r) => setTimeout(r, 3000)));
    const seen = await p.evaluate(() => ({
      rows: document.querySelectorAll('#dlQ li').length,
      err: (document.getElementById('dlError') || {}).textContent || '',
    }));
    assert.equal(seen.rows, CAP, 'no row was added past the cap: ' + seen.rows);
    assert.ok(/queue is full/i.test(seen.err), 'the press says the queue is full at once: ' + JSON.stringify(seen.err));
    assert.ok(/Remove an item to make room/i.test(seen.err), 'it names the control that exists: ' + JSON.stringify(seen.err));
    assert.equal(lookups - lookupsBefore, 0, 'the press did not ask the server about a link it cannot queue');
    console.log('round-cap ok: ' + JSON.stringify(seen.err));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-cap FAIL: ' + (e && e.message)); process.exit(1); });

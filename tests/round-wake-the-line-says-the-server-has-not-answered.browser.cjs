// While the running row waits for the free server, the card line above it must say so too - not "Downloading 1 / 1".
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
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
    // The start request must HANG: a refused one is a different state, with its own correct sentence.
    await ctx.route('**/*', (r) => {
      const url = r.request().url();
      if (url.startsWith(origin)) return r.continue();
      if (/\/tasks/.test(url)) return; // never answers
      return r.abort();
    });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
      localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { type: 'download', url: 'https://vimeo.com/111111111', kind: 'video' }, title: 'Row A' }]));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => { const b = document.getElementById('dlQStart'); if (b && !b.hidden) b.click(); });
    // The row's waking line appears at six seconds; the card's must appear with it.
    await p.evaluate(() => new Promise((r) => setTimeout(r, 9000)));
    const seen = await p.evaluate(() => ({
      row: (document.querySelector('#dlQ li') || {}).textContent || '',
      status: (document.getElementById('dlStatus') || {}).textContent || '',
    }));
    assert.ok(/waking up the free server/i.test(seen.row), 'the row says the server has not answered: ' + JSON.stringify(seen.row));
    assert.ok(/waking up the free server/i.test(seen.status), 'the card line says the same thing as the row: ' + JSON.stringify(seen.status));
    assert.ok(!/^Downloading \d+ \/ \d+$/.test(seen.status.trim()), 'the card line does not claim a download that is not happening: ' + JSON.stringify(seen.status));
    console.log('round-wake ok: row ' + JSON.stringify(seen.row.slice(0, 60)) + ' line ' + JSON.stringify(seen.status.slice(0, 60)));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-wake FAIL: ' + (e && e.message)); process.exit(1); });

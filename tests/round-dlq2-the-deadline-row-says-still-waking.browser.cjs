// The row the deadline queues must say what is true: the server has not answered yet, not that the items could not be checked.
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
    // The lookup request must HANG, not fail: a failed request is a real failure and the row is right to say the items could
    // not be checked. This route never answers, which is the state the deadline exists for.
    await ctx.route('**/*', (r) => {
      const url = r.request().url();
      if (url.startsWith(origin)) return r.continue();
      if (/\/tasks/.test(url)) return; // never resolves
      return r.abort();
    });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    await p.evaluate(() => {
      const u = document.getElementById('dlUrl');
      u.value = 'https://vimeo.com/123456789';
      u.dispatchEvent(new Event('input', { bubbles: true }));
      document.getElementById('dlQAllBtn').click();
    });
    const row = await p.evaluate(async () => {
      await new Promise((r) => setTimeout(r, 34000));
      const li = document.querySelector('#dlQ li');
      return li ? li.textContent.trim() : '';
    });
    assert.ok(row, 'the deadline queued a row: ' + JSON.stringify(row));
    // Round NNNN (w5): the sentence this pinned moved. The row now says "The free server did not answer in thirty seconds, so
    // the app never looked inside this link." - the same claim in the app's current words: the server did not answer, the link
    // was never read. The assertion still demands that the row blames the server, and the one below still forbids the row
    // claiming the items were checked and failed.
    assert.ok(/waking|taking longer|did not answer in thirty seconds/i.test(row), 'the row says the server is still waking: ' + JSON.stringify(row));
    assert.ok(!/could not be checked/i.test(row), 'the row does not claim the items were checked and failed: ' + JSON.stringify(row));
    console.log('round-dlq2 ok: the deadline row says ' + JSON.stringify(row.slice(0, 90)));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-dlq2 FAIL: ' + (e && e.message)); process.exit(1); });

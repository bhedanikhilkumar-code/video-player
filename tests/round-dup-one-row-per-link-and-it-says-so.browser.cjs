// Pressing "Queue links" with a link the queue already holds must keep one row and say so - not add a silent second row.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const A = 'https://vimeo.com/111111111', B = 'https://vimeo.com/222222222';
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
    // The lookup hangs: this is the state the queue is in while a link is being opened, and the deadline path is where the
    // duplicate row used to appear. A refused request is a different path and would not prove the press kept one row.
    await ctx.route('**/*', (r) => {
      const url = r.request().url();
      if (url.startsWith(origin)) return r.continue();
      if (/\/tasks/.test(url)) { lookups++; return; } // never answers
      return r.abort();
    });
    await ctx.addInitScript((A) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ hist: [], favs: [], queue: [], later: [] }));
      localStorage.setItem('vp-dl-queue.v1', JSON.stringify([{ body: { type: 'download', url: A, kind: 'video' }, title: 'Row A' }]));
    }, A);
    const p = await ctx.newPage();
    p.setDefaultTimeout(60000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1600);
    const press = (u) => p.evaluate((u) => { const el = document.getElementById('dlUrl'); el.value = u; el.dispatchEvent(new Event('input', { bubbles: true })); document.getElementById('dlQAllBtn').click(); }, u);
    const read = () => p.evaluate(() => ({ rows: document.querySelectorAll('#dlQ li').length, err: (document.getElementById('dlError') || {}).textContent || '' }));

    // 1. the link the queue already holds: one row, a sentence, no lookup
    const lookupsBefore = lookups;
    await press(A);
    await p.evaluate(() => new Promise((r) => setTimeout(r, 3000)));
    const dup = await read();
    assert.equal(dup.rows, 1, 'the queue still holds one row for that link: ' + dup.rows);
    assert.ok(/already in the queue/i.test(dup.err), 'the press says the link is already queued: ' + JSON.stringify(dup.err));
    assert.equal(lookups - lookupsBefore, 0, 'no lookup was spent on a link the queue already holds');
    // 2. a different link still gets its row - the press is not broken for new links
    await press(B);
    await p.evaluate(() => new Promise((r) => setTimeout(r, 34000)));
    const other = await read();
    assert.equal(other.rows, 2, 'a different link still joins the queue: ' + other.rows);
    console.log('round-dup ok: dup ' + JSON.stringify(dup.err) + ' rows after B ' + other.rows);
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('round-dup FAIL: ' + (e && e.message)); process.exit(1); });

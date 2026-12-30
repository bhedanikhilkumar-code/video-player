// Run with: node tests/round9204-the-search-count-says-what-it-counts.browser.cjs
//
// The library search's summary line read "Showing 2 of 4 matching rows." when two of the four rows matched - the "of 4"
// is the rows considered, not the matches, so the sentence said four rows matched. It now reads "Showing 2 of 4" and the
// per-list breakdown beside it ("· Favourites 1 · History 1") says where the two came from, which is the queue filter's own
// wording for the same fact.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8559;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : file.endsWith('.webmanifest') ? 'application/manifest+json' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const context = await browser.newContext({ viewport: { width: 900, height: 900 } });
    await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
    await context.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const row = (t, id) => ({ url: 'https://www.youtube.com/watch?v=' + id, title: t, id, t: 10, at: Date.now() });
      localStorage.setItem('vp-library.v1', JSON.stringify({
        hist: [row('Alpha video', 'aaaaaaaaaaa'), row('Beta clip', 'bbbbbbbbbbb'), row('Gamma thing', 'ccccccccccc')],
        favs: [row('Alpha favourite', 'ddddddddddd')],
        queue: [], later: []
      }));
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2000);
    const type = async (q) => { await p.evaluate((v) => { const i = document.getElementById('libSearch'); i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); }, q); await p.waitForTimeout(800); };
    const msg = () => p.evaluate(() => document.getElementById('libSearchMsg').textContent.replace(/\s+/g, ' ').trim());

    await type('alpha');
    const line = await msg();
    assert.ok(/Showing 2 of 4/.test(line), 'the count reads "Showing 2 of 4" (' + line + ')');
    assert.ok(!/matching rows/i.test(line), 'and it does not call all four rows matches (' + line + ')');
    assert.ok(/Favourites 1/.test(line) && /History 1/.test(line), 'the breakdown still says where the two came from (' + line + ')');

    // The no-match state keeps its own sentence.
    await type('zzz');
    const none = await msg();
    assert.ok(/Nothing matches/i.test(none), 'a query with no matches still says so (' + none + ')');

    await context.close();
    console.log('PASS the search count says what it counts: "' + line + '" and no matches reads "' + none + '".');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

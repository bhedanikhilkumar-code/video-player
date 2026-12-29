// Run with: node tests/round9199b-the-queue-filter-count-reads-in-every-language.browser.cjs
//
// The queue filter's count line is written as T("{v} of {t} shown") with {v} the rows shown and {t} the queue's rows.
// The English rows put {v} first; the Hindi and Gujarati rows put {v} first too, which reads backwards in both - "2 of 5
// shown" came out as "2 में से 5 दिख रहे", i.e. five of two. This pins the number order in all three languages.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8563;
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
        hist: [], favs: [], later: [],
        queue: [row('Alpha one', 'a1111111111'), row('Alpha two', 'a2222222222'), row('Beta one', 'b1111111111'), row('Beta two', 'b2222222222'), row('Gamma one', 'c1111111111')]
      }));
    });
    const p = await context.newPage();
    await p.goto('http://localhost:' + PORT + '/');
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(2000);

    const line = () => p.evaluate(() => {
      const i = [...document.querySelectorAll('input')].find((x) => /filter the queue|कतार फ़िल्टर|કતાર ફિલ્ટર/i.test(x.placeholder || ''));
      if (!i) return null;
      const host = i.parentElement;
      const msg = host ? host.querySelector('.hint, [role="status"], p, span') : null;
      return msg ? msg.textContent.replace(/\s+/g, ' ').trim() : '';
    });
    const type = async (q) => { await p.evaluate((v) => { const i = [...document.querySelectorAll('input')].find((x) => /filter the queue|कतार फ़िल्टर|કતાર ફિલ્ટર/i.test(x.placeholder || '')); if (i) { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); } }, q); await p.waitForTimeout(700); };

    // Premise: five queue rows, two of them match "alpha".
    await type('alpha');
    const en = await line();
    assert.equal(en, '2 of 5 shown', 'English reads "2 of 5 shown" (saw "' + en + '")');

    // Hindi: the sentence has to put the total first, because "{t} में से {v}" is "v out of t".
    await p.click('#langBtn');
    await p.waitForTimeout(1200);
    await type('alpha');
    const hi = await line();
    assert.ok(/^5\b/.test(hi), 'Hindi puts the queue total (5) first (saw "' + hi + '")');
    assert.ok(/\b2\b/.test(hi), 'and the shown count (2) second');

    // Gujarati: the same rule.
    await p.click('#langBtn');
    await p.waitForTimeout(1200);
    await type('alpha');
    const gu = await line();
    assert.ok(/^5\b/.test(gu), 'Gujarati puts the queue total (5) first (saw "' + gu + '")');
    assert.ok(/\b2\b/.test(gu), 'and the shown count (2) second');

    await context.close();
    console.log('PASS the queue filter count reads in every language: "' + en + '" / "' + hi + '" / "' + gu + '".');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

// Round 16769 (w11): the loop library card is 290 px wide at a 390 px viewport, and the video filter select inside it
// renders 336 px, so the filter row ran 46 px past the card in every language. Round 419's guard has been red on main
// for this. The card's grid column took the select's intrinsic width instead of the card's; it is minmax(0,1fr) now and
// the select is capped at the card's width.
// GUARD-BUDGET: 90 s
// Run: NODE_PATH=/workspace/vp-test-tools/node_modules node tests/round16769-loop-library-fits-a-phone.browser.cjs
const languageTap = require('./language-tap.cjs');
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8499, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8499') ? route.continue() : route.abort());
    await page.addInitScript(() => {
      if (location.hostname !== 'localhost') return;
      localStorage.setItem('vp-practice-loops.v1', JSON.stringify(Object.fromEntries(['dQw4w9WgXcQ', '9bZkp7q19f0'].map((id, j) => [id, Array.from({ length: 10 }, (_, i) => ({ name: 'Drill ' + (j * 10 + i), a: i * 10, b: i * 10 + 5 }))]))));
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    await page.goto('http://localhost:8499');
    await page.waitForFunction(() => window.__vpMainOk325 === true);
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click();
    await page.locator('#controls').waitFor({ state: 'visible' });
    await page.locator('#loopLibCard296').evaluate((e) => { e.open = true; });
    assert.ok(await page.locator('#loopLibList296 > .row').count() > 0, 'premise: the library has rows to show');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.waitForTimeout(300);
    for (const lang of ['hi', 'gu', 'en']) {
      await languageTap(page);
      const dims = await page.locator('#loopLibCard296').evaluate((e) => {
        const card = e.getBoundingClientRect();
        const wide = [];
        e.querySelectorAll('*').forEach((n) => { const r = n.getBoundingClientRect(); if (r.right > card.right + 1) wide.push((n.id || n.tagName) + ' ' + Math.round(r.width)); });
        return { scroll: e.scrollWidth, client: e.clientWidth, wide: wide.slice(0, 4) };
      });
      assert.ok(dims.scroll <= dims.client + 1, lang + ': the filter row stays inside the card - ' + JSON.stringify(dims));
    }
    assert.deepEqual(errors, []);
    console.log('round16769: the loop library filter row fits a phone');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error(e); server.close(); process.exitCode = 1; });

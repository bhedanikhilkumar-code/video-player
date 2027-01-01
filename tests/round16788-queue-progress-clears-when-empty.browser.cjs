// Round 16788 (w30): emptying the queue left its status line on the last count.
// Run with Playwright and local Chrome: node tests/round16788-queue-progress-clears-when-empty.browser.cjs
// What it measures: #qProgSr is a role="status" aria-live="polite" region that carries the queue bar's count, so a screen
// reader hears where the playing video sits. Removing the only queued row hides the bar - and on the base the region kept
// the last text ("1 / 1"), a position in a queue that no longer holds anything. Nothing on screen showed it, which is why
// only a read of the region finds it.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8501, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8501') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await page.goto('http://localhost:8501'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    // Load through the real form. Network media is intentionally blocked in this component test.
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click(); await page.locator('#controls').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Add to queue/i }).first().click();
    // The line is written a moment after the press (the bar repaints from its own update), so wait for it rather than
    // reading at the instant of the click - a synchronous read here is the stale pin this file replaces.
    await page.waitForFunction(() => (document.getElementById('qProgSr') || {}).textContent === '1 / 1', null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.getElementById('qProgSr').textContent), '1 / 1');
    assert.equal(await page.locator('#queueList').getByRole('button', { name: /^Remove/ }).count(), 1);
    await page.locator('#queueList').getByRole('button', { name: /^Remove/ }).first().click();
    await page.waitForFunction(() => document.querySelectorAll('#queueList button[aria-label^="Remove"]').length === 0, null, { timeout: 15000 });
    assert.equal(await page.evaluate(() => document.getElementById('qProg').hidden), true);
    // Bounded wait, so the base fails here on the stale text instead of hanging.
    await page.waitForFunction(() => (document.getElementById('qProgSr') || {}).textContent === '', null, { timeout: 4000 }).catch(() => {});
    assert.equal(await page.evaluate(() => document.getElementById('qProgSr').textContent), '');
    assert.deepEqual(errors, []);
    console.log('Queue progress: emptying the queue clears its status line, so a screen reader is not left on a position that no longer exists.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

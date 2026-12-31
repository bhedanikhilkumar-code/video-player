// Round 16938 (w30): emptying the queue left the pick bar up, telling a screen reader to tap videos that are not there.
// Run with Playwright and local Chrome: node tests/round16938-pick-bar-leaves-an-empty-queue.browser.cjs
// #qPickCount is a role="status" aria-live="polite" line. On the base, pick mode on with the only queued row picked and
// then removed leaves the bar visible and that line reading "Tap videos to pick them." over an empty queue. The bar's own
// rule hides it when the queue is empty, so this reads the state the app settles into rather than the instant of a click.
const { chromium } = require('playwright');
const fs = require('fs'), http = require('http'), assert = require('node:assert/strict'), path = require('path');
const root = path.resolve(__dirname, '..');
const server = http.createServer((q, r) => {
  const file = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
  try { r.setHeader('Content-Type', file.endsWith('.html') ? 'text/html' : file.endsWith('.js') ? 'application/javascript' : 'application/octet-stream'); r.end(fs.readFileSync(file)); }
  catch { r.statusCode = 404; r.end(); }
});
(async () => {
  await new Promise(r => server.listen(8503, r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox'] });
  try {
    const page = await browser.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8503') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await page.goto('http://localhost:8503'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    // Load through the real form. Network media is intentionally blocked in this component test.
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click(); await page.locator('#controls').waitFor({ state: 'visible' });
    await page.getByRole('button', { name: /Add to queue/i }).first().click();
    await page.waitForFunction(() => document.querySelectorAll('#queueList button[aria-label^="Remove"]').length === 1, null, { timeout: 15000 });
    await page.locator('#qPickBtn').click();
    await page.waitForFunction(() => { const b = document.getElementById('qPickBar'); return b && !b.hidden; }, null, { timeout: 15000 });
    await page.locator('#queueList').getByRole('button', { name: /^Pick:/ }).first().click();
    await page.waitForFunction(() => /1 picked/.test((document.getElementById('qPickCount') || {}).textContent || ''), null, { timeout: 15000 });
    await page.locator('#queueList').getByRole('button', { name: /^Remove/ }).first().click();
    await page.waitForFunction(() => document.querySelectorAll('#queueList button[aria-label^="Remove"]').length === 0, null, { timeout: 15000 });
    // Bounded wait, so the base fails on the visible bar instead of hanging.
    await page.waitForFunction(() => document.getElementById('qPickBar').hidden === true, null, { timeout: 5000 }).catch(() => {});
    assert.equal(await page.evaluate(() => document.getElementById('qPickBar').hidden), true);
    assert.equal(await page.evaluate(() => document.getElementById('qPickBar').offsetParent), null);
    assert.deepEqual(errors, []);
    console.log('Pick bar: an emptied queue takes the bar with it, so its status line stops asking for videos that are gone.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

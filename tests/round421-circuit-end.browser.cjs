// Run with Playwright and local Chrome: node tests/round421-circuit-end.browser.cjs
//
// Round 13246: this guard selected the picker option by the value "0" and could never pass - round 12811 gave
// every option the value "lp:" + name + NUL + a + NUL + b, so the only empty value on the select is the
// placeholder, and the 30 s it spent was Playwright retrying a selector the app had stopped using. It selects
// the one saved loop by position now, which is what it always meant. Measured after the repair: 9.0 s, three
// runs in a row, against the 30 s default.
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
    const context = await browser.newContext(); const page = await context.newPage(); const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    await page.route('**/*', route => route.request().url().startsWith('http://localhost:8499') ? route.continue() : route.abort());
    await page.addInitScript(() => { if (location.hostname !== 'localhost') return; localStorage.setItem('vp-practice-loops.v1', JSON.stringify({ dQw4w9WgXcQ: [{name:'Final phrase',a:205,b:213}] })); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    await page.goto('http://localhost:8499'); await page.waitForFunction(() => window.__vpMainOk325 === true);
    // Load through the real form. Network media is intentionally blocked in this component test.
    await page.locator('#linkInput').fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.locator('#loadBtn').click(); await page.locator('#controls').waitFor({ state: 'visible' });
    const playerEvent=async(event,info)=>page.evaluate(({event,info})=>window.dispatchEvent(new MessageEvent('message',{source:document.querySelector('#frameBox iframe').contentWindow,origin:'https://www.youtube-nocookie.com',data:{event,info}})),{event,info});
    await playerEvent('onReady');await playerEvent('infoDelivery',{currentTime:0,duration:213});await playerEvent('onStateChange',1);
    await page.locator('#circuit421').evaluate(e=>e.open=true);await page.locator('#circuitPick421').selectOption({ index: 1 });await page.locator('#circuitAdd421').click();await page.locator('#circuitGo421').click();
    await playerEvent('infoDelivery',{currentTime:213,duration:213});
    assert.equal(await page.evaluate(()=>window.__vpCircuitActive421()),true,'A full-end loop must keep ownership until ended arrives');
    await playerEvent('onStateChange',0);assert.equal(await page.evaluate(()=>window.__vpCircuitActive421()),false);assert.match(await page.locator('#circuitStatus421').textContent(),/complete/);
    assert.deepEqual(errors,[]);console.log('A circuit whose last loop ends exactly at video end completes from ended without releasing to auto-next early.');
  } finally { await browser.close(); server.close(); }
})().catch(e => { console.error(e); server.close(); process.exitCode = 1; });

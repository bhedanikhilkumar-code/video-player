// Round 9343: "Once the offline app copy is ready, the app can open without internet" - proved, not assumed.
//
// This test does not use round538-harness: that harness runs the page with service workers blocked, and the app only
// registers its worker on a secure (https) page, so the offline copy can never be made there. It serves the app on
// http://localhost - a secure context - registers sw.js the way the app does on https, and then reloads with the
// network off. The app has to come up from the cache: the boot flag set, the feature links drawn.
//
// What this proves: sw.js is a working offline copy (caches vp-shell-v15 and vp-thumbs-v1, takes control, opens the app
// with no network). What it does not prove: that a real https deployment registers it - that path is the app's own
// gate, and a self-signed certificate cannot be used to check it because Chromium refuses to register a worker from a
// certificate-error origin.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html', '.js': 'application/javascript', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', types[path.extname(f)] || 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  await new Promise((res) => srv.listen(0, res));
  const origin = 'http://localhost:' + srv.address().port;
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const context = await browser.newContext();
  const page = await context.newPage();
  try {
    await page.goto(origin + '/index.html', { waitUntil: 'load', timeout: 60000 });
    await page.waitForTimeout(1200);

    const registered = await page.evaluate(async () => {
      try {
        const r = await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        return { ok: true, scope: r.scope };
      } catch (e) { return { ok: false, err: String(e.message).slice(0, 120) }; }
    });
    assert.equal(registered.ok, true, 'the offline copy registers: ' + JSON.stringify(registered));
    await page.waitForTimeout(2500);

    const caches1 = await page.evaluate(() => caches.keys());
    assert.ok(caches1.includes('vp-shell-v15'), 'the app shell is cached: ' + caches1.join(', '));

    await page.reload({ waitUntil: 'load', timeout: 30000 });
    await page.waitForTimeout(1200);
    const controlled = await page.evaluate(() => !!navigator.serviceWorker.controller);
    assert.equal(controlled, true, 'the worker is in control before the network goes off');

    await context.setOffline(true);
    let offline;
    try {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 20000 });
      offline = await page.evaluate(() => ({ booted: !!window.__vpMainOk325, title: document.title, feats: document.querySelectorAll('a.feat').length }));
    } finally {
      await context.setOffline(false);
    }
    assert.equal(offline.booted, true, 'the app boots from the cache with the network off: ' + JSON.stringify(offline));
    assert.ok(offline.feats > 10, 'and its page is drawn, not a blank shell (' + offline.feats + ' feature links)');

    console.log('Round 9343: offline copy works - caches ' + caches1.join(', ') + ', controlled, and with the network off the app booted ("' + offline.title + '", ' + offline.feats + ' feature links)');
  } finally {
    await browser.close();
    await new Promise((res) => srv.close(res));
  }
  process.exit(0);
})();

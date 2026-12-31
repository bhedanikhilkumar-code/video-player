// Run with: node tests/round9203-a-pinned-row-survives-a-reload.browser.cjs
//
// A pin is remembered "on this device only" (vp-pal-pins.v1), so the promise is that it outlives the page as well as a
// language switch. Round 9202 proved the switch; this reloads the page and reads the pinned group again - and then once
// more after a language switch and a reload together, because a pin stored as a key that only resolves in the language it
// was pinned in would pass the first check and fail the second.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8557;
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
      // The tour flag only; the language is whatever the app saved, which is the point of the second half.
      localStorage.setItem('vp-tour.v1', '1');
      if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e)));
    const ready = async () => { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 }); await p.waitForTimeout(1800); };
    const pins = () => p.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-pal-pins.v1') || '[]'); } catch (e) { return ['<unreadable>']; } });
    const pinnedGroup = () => p.evaluate(() => {
      const caps = [...document.querySelectorAll('#vpPalList .vp-pal-grpcap')];
      const cap = caps.find((c) => /pin|पिन|પિન/i.test(c.textContent));
      if (!cap) return { found: false, captions: caps.map((c) => c.textContent.trim().slice(0, 20)) };
      const rows = [];
      let n = cap.nextElementSibling;
      while (n && !n.classList.contains('vp-pal-grpcap')) {
        if (n.classList && n.classList.contains('vp-pal-item')) rows.push(n.textContent.trim().replace(/\s+/g, ' ').slice(0, 60));
        n = n.nextElementSibling;
      }
      return { found: true, rows };
    });
    const openEmptyFinder = async () => {
      await p.keyboard.press('Control+k');
      await p.waitForTimeout(400);
      await p.evaluate(() => { const i = document.getElementById('vpPalIn'); i.value = ''; i.dispatchEvent(new Event('input', { bubbles: true })); });
      await p.waitForTimeout(600);
    };

    await p.goto('http://localhost:' + PORT + '/');
    await ready();
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(400);
    await p.keyboard.type('subtitle');
    await p.waitForTimeout(500);
    const pinnedLabel = await p.evaluate(() => {
      const row = document.querySelector('#vpPalList .vp-pal-item');
      const pin = row ? row.querySelector('[class*="pin"], [data-pin], [aria-label*="pin" i]') : null;
      if (!pin) return null;
      const label = row.textContent.trim().replace(/\s+/g, ' ').replace(/☆|★/g, '').trim().slice(0, 50);
      pin.click();
      return label;
    });
    assert.ok(pinnedLabel, 'the row offers a pin control');
    await p.waitForTimeout(400);
    const stored = await pins();
    assert.ok(stored.length === 1, 'one pin is stored (' + JSON.stringify(stored) + ')');

    // Reload: the same device, a fresh page.
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    await openEmptyFinder();
    const afterReload = await pinnedGroup();
    assert.equal(afterReload.found, true, 'after a reload the pinned group is there (captions: ' + (afterReload.captions || []).join(' | ') + ')');
    assert.equal(afterReload.rows.length, 1, 'with the pinned row in it ("' + (afterReload.rows[0] || '') + '")');
    assert.equal(afterReload.rows[0].replace(/☆|★|📌/g, '').trim(), pinnedLabel, 'and it is the same row');
    assert.deepEqual(await pins(), stored, 'the stored key is unchanged by the reload');

    // Switch to Hindi, then reload again: a key that only resolves in English would pass the first check and fail here.
    await p.keyboard.press('Escape');
    await p.waitForTimeout(300);
    await p.click('#langBtn');
    await p.waitForTimeout(1200);
    await p.reload({ waitUntil: 'domcontentloaded' });
    await ready();
    await openEmptyFinder();
    const afterLangReload = await pinnedGroup();
    assert.equal(afterLangReload.found, true, 'after a language switch and a reload the pinned group is still there');
    assert.equal(afterLangReload.rows.length, 1, 'with the pinned row still in it ("' + (afterLangReload.rows[0] || '') + '")');
    assert.ok(/[\u0900-\u097F]/.test(afterLangReload.rows[0]), 'written in the language the app is now in ("' + afterLangReload.rows[0] + '")');
    assert.deepEqual(await pins(), stored, 'and the key survived both');

    assert.equal(errors.length, 0, 'nothing threw (saw: ' + errors.slice(0, 2).join(' | ') + ')');
    await context.close();
    console.log('PASS a pinned row survives a reload: "' + pinnedLabel + '" stored as ' + JSON.stringify(stored) +
      ', present after a reload ("' + afterReload.rows[0] + '") and after a language switch plus reload ("' + afterLangReload.rows[0] + '").');
  } finally {
    await browser.close();
    server.close();
  }
})().catch((e) => { console.error(e); process.exitCode = 1; });

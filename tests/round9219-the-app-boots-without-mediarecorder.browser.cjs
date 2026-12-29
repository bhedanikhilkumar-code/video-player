// Run with: node tests/round9219-the-app-boots-without-mediarecorder.browser.cjs
//
// Round 9218 measured the install path in WebKit, and the page did not finish booting there: the bundle runs this at
// module top level, with no guard -
//
//     if(f&&!MediaRecorder.isTypeSupported('video/mp4')&&!MediaRecorder.isTypeSupported('audio/mp4')){ ... }
//
// - and a browser without MediaRecorder (WebKitGTK/WPE, Safari before 14.1, some in-app browsers) throws a
// ReferenceError at that line, which aborts the rest of the bundle: VPChannelRouter543 never exists, __vpWnew283 is
// never a function, and __vpMainOk325 never turns true. One absent capability takes the whole page down instead of the
// one feature, and the app already guards the same API elsewhere ("typeof MediaRecorder === 'undefined'").
//
// This test is the same fault in Chromium: delete the global before the page runs, and require that the page still
// boots. Chromium is where the repo's harness can take the API away on purpose; the WebKit reading is the note.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8577;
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
      // Take the API away the way a browser that never shipped it has it: absent, not undefined.
      try { delete window.MediaRecorder; } catch (e) {}
      try { delete window.webkitMediaRecorder; } catch (e) {}
    });
    const p = await context.newPage();
    const errors = [];
    p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 200)));
    await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });

    // The premise: if the global is still here, this test proves nothing about a browser without it.
    const gone = await p.evaluate(() => typeof window.MediaRecorder === 'undefined' && typeof MediaRecorder === 'undefined');
    assert.equal(gone, true, 'the premise holds: MediaRecorder is absent from this page');

    let booted = true;
    try { await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 20000 }); } catch { booted = false; }
    const recorderError = errors.filter((e) => /MediaRecorder/.test(e));
    assert.deepEqual(recorderError, [], 'no ReferenceError names MediaRecorder (' + JSON.stringify(errors.slice(0, 4)) + ')');
    assert.equal(booted, true, 'the page reaches __vpMainOk325 with MediaRecorder absent (page errors: ' + JSON.stringify(errors.slice(0, 4)) + ')');

    await p.waitForTimeout(1200);
    // Boot alone is not enough: the bundle used to die part-way, so something defined later has to still work. The
    // finder is a user-visible surface, opened by Ctrl+K, built at runtime.
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(600);
    const finder = await p.evaluate(() => {
      const d = document.getElementById('vpPal');
      const open = !!d && (d.open === true || d.hasAttribute('open')) && !!d.getClientRects().length;
      return { open, items: document.querySelectorAll('#vpPalList .vp-pal-item').length };
    });
    assert.equal(finder.open, true, 'the finder still opens after the line that used to throw');
    assert.ok(finder.items > 0, 'the finder has rows (' + finder.items + ')');

    // The clip format select is what that line edits; it must still exist and offer something.
    const formats = await p.evaluate(() => {
      const f = document.getElementById('clipFmt586');
      return f ? [...f.options].map((o) => o.value) : null;
    });
    assert.ok(Array.isArray(formats) && formats.length > 0, 'the clip format select still offers a format (' + JSON.stringify(formats) + ')');

    console.log('ok: boots without MediaRecorder, finder opens with ' + finder.items + ' rows, clip formats ' + JSON.stringify(formats));
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

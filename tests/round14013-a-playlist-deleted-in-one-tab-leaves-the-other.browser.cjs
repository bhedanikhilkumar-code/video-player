/* Round 14013 (w12): a playlist deleted in one tab leaves the other tab's screen, and the other tab does not put it back.

   Two real tabs in one browser context, the app's own storage event doing the work. Measured on the base bundle before the
   round: the tab still showing the playlist wrote it back into vp-playlists.v1 a beat after the other tab deleted it, so the
   delete was lost and the row never left the screen. */
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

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
  const errors = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      localStorage.setItem('vp-playlists.v1', JSON.stringify([{ name: 'Mix', items: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }] }]));
    });
    const A = await ctx.newPage(), B = await ctx.newPage();
    for (const [name, p] of [['A', A], ['B', B]]) {
      p.on('pageerror', (e) => errors.push(name + ': ' + String(e).slice(0, 160)));
      p.setDefaultTimeout(20000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    }
    await A.waitForTimeout(900); await B.waitForTimeout(900);

    const shown = () => B.evaluate(() => Array.from(document.querySelectorAll('#plList .pl-name')).map((e) => e.textContent.trim()));
    const stored = () => B.evaluate(() => { try { return JSON.parse(localStorage.getItem('vp-playlists.v1') || '[]').map((p) => p.name); } catch (e) { return null; } });

    assert.deepEqual(await shown(), ['Mix'], 'the second tab starts with the playlist on screen');
    assert.deepEqual(await stored(), ['Mix'], 'and in the store');

    // the other tab deletes it, the way the app does: one write, no second tab involved.
    await A.evaluate(() => localStorage.setItem('vp-playlists.v1', '[]'));
    await B.waitForTimeout(1500);

    assert.deepEqual(await shown(), [], 'the deleted playlist leaves the other tab\'s screen: ' + JSON.stringify(await shown()));
    assert.deepEqual(await stored(), [], 'and the other tab does not put it back in the store: ' + JSON.stringify(await stored()));

    // and it stays gone: a second look a moment later, in case the repair runs late.
    await B.waitForTimeout(1500);
    assert.deepEqual(await stored(), [], 'the store is still empty a moment later: ' + JSON.stringify(await stored()));
    assert.deepEqual(await shown(), [], 'and the row is still off the screen');
    assert.deepEqual(errors, [], 'neither tab threw');
    console.log('PASS a playlist deleted in one tab leaves the other tab\'s screen, is not written back, stays gone, and neither tab throws');
  } finally { await br.close().catch(() => {}); srv.close(); }
})();

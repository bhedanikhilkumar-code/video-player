// GUARD-BUDGET: 90 s - one boot and three queued links; measured ~25 s on this box 2026-12-26
// Round w30 (queue undo): Undo puts the row back where it was, or the note does not say the queue was restored.
//
// Measured on main 1233f95: three links queued a,z,m; the middle row removed; Undo pressed. The row came back at the
// END (a,m,z) and the note said "Queue restored". In a queue the order IS the content - it is the play order - so a
// restore that moves the video to the end is not a restore. Instrumented: the undo computed the right list (a,z,m), the
// save's merge then compacted positions around it and m took z's place.
//
// The guard holds: after Undo the order is exactly the order before the removal, for a row taken from the middle and for
// a row taken from the top, and the "Queue restored" note appears only when that holds.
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
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => { const u = route.request().url(); if (u.startsWith(origin)) return route.continue(); return route.abort(); });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1000);
    const order = () => p.evaluate(() => Array.from(document.querySelectorAll('#queueList > li')).map((li) => ((li.querySelector('bdi') || li).textContent || '').trim().slice(6, 12)));
    const note = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '');
    for (const id of ['aaaaaaaaaaa', 'zzzzzzzzzzz', 'mmmmmmmmmmm']) {
      await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=' + id);
      await p.locator('#queueBtn').click();
      await p.waitForTimeout(900);
    }
    const before = await order();
    assert.equal(before.length, 3, 'three links are queued: ' + JSON.stringify(before));

    // a row taken from the middle
    await p.evaluate(() => { document.querySelectorAll('#queueList > li')[1].querySelector('button[aria-label^="Remove"]').click(); });
    await p.waitForTimeout(900);
    assert.equal((await order()).length, 2, 'the row really went');
    const undo = p.locator('#vpToast .vp-undo');
    assert.ok(await undo.count(), 'the removal offers Undo');
    await undo.first().click();
    await p.waitForTimeout(1200);
    const back = await order();
    const said = await note();
    console.log('middle row: before ' + JSON.stringify(before) + ' after undo ' + JSON.stringify(back) + ' note ' + JSON.stringify(said));
    assert.deepEqual(back, before, 'the row comes back where it was: ' + JSON.stringify(back));
    if (/Queue restored/.test(said)) assert.deepEqual(back, before, 'the note claims a restore only when the order is back');

    // a row taken from the top
    await p.evaluate(() => { document.querySelectorAll('#queueList > li')[0].querySelector('button[aria-label^="Remove"]').click(); });
    await p.waitForTimeout(900);
    const undo2 = p.locator('#vpToast .vp-undo');
    assert.ok(await undo2.count(), 'the second removal offers Undo too');
    await undo2.first().click();
    await p.waitForTimeout(1200);
    const back2 = await order();
    console.log('top row:    before ' + JSON.stringify(before) + ' after undo ' + JSON.stringify(back2));
    assert.deepEqual(back2, before, 'a row taken from the top comes back to the top: ' + JSON.stringify(back2));
    console.log('PASS the undo puts the row back where it was');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

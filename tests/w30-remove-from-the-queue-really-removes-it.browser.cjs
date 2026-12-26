// GUARD-BUDGET: 90 s - one boot, three queued links and one device file; measured ~35 s on this box 2026-12-26
// Round w30 (queue rows): pressing a row's Remove takes the row out, or the app does not say it did.
//
// Measured on main 43cfeff with three links queued: pressing the middle row's "Remove: <title>" chip left the list at
// three rows with that row moved to the end, and the note still said "Removed from queue". The row is still in the
// queue, so the person is told their video is gone while it sits at the bottom of the list - and the queue keeps a
// video they asked to drop. This guard holds the three things that must be true together:
//   1. one row fewer,
//   2. the removed video is nowhere in the list,
//   3. the "Removed from queue" note appears only when 1 and 2 hold.
// It drives a link row and a device-file row, so a repair for one cannot break the other.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : (f.endsWith('.mp4') ? 'video/mp4' : 'application/octet-stream'));
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, serviceWorkers: 'block' });
    await ctx.route('**/*', async (route) => {
      const u = route.request().url();
      if (u.startsWith(origin)) return route.continue();
      return route.abort();
    });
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
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    const titles = () => p.evaluate(() => Array.from(document.querySelectorAll('#queueList > li')).map((li) => ((li.querySelector('bdi') || li).textContent || '').trim().slice(0, 40)));
    const note = () => p.evaluate(() => (document.querySelector('#vpToast .vp-toast-text3391') || {}).textContent || '');

    // ---- a link row ----
    for (const id of ['aaaaaaaaaaa', 'zzzzzzzzzzz', 'mmmmmmmmmmm']) {
      await p.locator('#linkInput').fill('https://www.youtube.com/watch?v=' + id);
      await p.locator('#queueBtn').click();
      await p.waitForTimeout(900);
    }
    const before = await titles();
    assert.equal(before.length, 3, 'three links are queued: ' + JSON.stringify(before));
    const gone = before[1];
    await p.evaluate(() => { document.querySelectorAll('#queueList > li')[1].querySelector('button[aria-label^="Remove"]').click(); });
    await p.waitForTimeout(1000);
    const after = await titles();
    const said = await note();
    console.log('link row: before ' + JSON.stringify(before) + ' after ' + JSON.stringify(after) + ' note ' + JSON.stringify(said));
    assert.equal(after.length, before.length - 1, 'one row fewer after Remove: ' + JSON.stringify(after));
    assert.deepEqual(after.filter((t) => t === gone), [], 'the removed video is nowhere in the list: ' + JSON.stringify(after));
    if (/Removed from queue/.test(said)) {
      assert.equal(after.length, before.length - 1, 'the note claims a removal only when the row really went');
    }

    // ---- a device-file row ----
    await p.setInputFiles('#lpFile', [path.join(root, 'tests/fixtures/w17-two-seconds.mp4')]);
    await p.waitForTimeout(2500);
    const fileRow = await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button[aria-label^="Remove"]')).filter((x) => /\.mp4/.test(x.getAttribute('aria-label') || ''));
      return b.length ? { label: b[0].getAttribute('aria-label'), count: b.length } : null;
    });
    console.log('device-file remove chip ' + JSON.stringify(fileRow));
    assert.ok(fileRow, 'the device file has its own Remove chip');
    const rowsBefore = await p.evaluate(() => document.querySelectorAll('#lpRecsList505 > li, .pl-item').length);
    await p.evaluate(() => {
      const b = Array.from(document.querySelectorAll('button[aria-label^="Remove"]')).filter((x) => /\.mp4/.test(x.getAttribute('aria-label') || ''))[0];
      b.click();
    });
    await p.waitForTimeout(900);
    const rowsAfter = await p.evaluate(() => document.querySelectorAll('#lpRecsList505 > li, .pl-item').length);
    const stillThere = await p.evaluate(() => Array.from(document.querySelectorAll('button[aria-label^="Remove"]')).filter((x) => /\.mp4/.test(x.getAttribute('aria-label') || '')).length);
    console.log('device file rows ' + rowsBefore + ' -> ' + rowsAfter + ', its Remove chips ' + fileRow.count + ' -> ' + stillThere);
    // the file can sit in more than one list (the shelf and the local queue), so one press takes it out of all of them
    assert.equal(stillThere, 0, 'no Remove chip for that file is left: ' + stillThere);
    console.log('PASS a removed queue row is really gone, and the note only says so when it is');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

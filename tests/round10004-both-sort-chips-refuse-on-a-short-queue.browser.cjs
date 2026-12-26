// Round 10004 (worker 5): what each sort chip says when there is nothing to sort.
//
// A one-row queue cannot be sorted by either chip, and each chip refuses for its own reason: the A-Z chip needs rows with
// titles, the length chip needs rows with lengths. Two ways that could go wrong and neither is caught by a sort test -
// a chip that refuses with the other chip's sentence, and a chip that refuses while still relabelling itself or leaving a
// "sorted" toast behind, which would read as a sort that happened.
//
// Measured here (390x844, English), one titled row seeded through the backup import:
//   A-Z      "Need at least 2 videos with known titles after the current one to sort."
//   length   "Need at least 2 more videos after the current one to sort."
// with the order, both chip labels and the toast unchanged by either refusal.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }];

(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });

  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
    await ctx.addInitScript(() => { if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' })); });
    const p = await ctx.newPage(); p.setDefaultTimeout(25000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(600);

    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [] }), 'utf8') });
    // Round 13498 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const st = () => p.evaluate(() => {
      const L = JSON.parse(localStorage.getItem('vp-library.v1'));
      return {
        order: L.queue.map((x) => x.title || x.id),
        az: (document.querySelector('#sortAzQueueBtn') || {}).textContent || '',
        len: (document.querySelector('#sortLenQueueBtn') || {}).textContent || '',
        toast: (document.querySelector('#vpToast') || {}).textContent || '',
        err: (document.querySelector('#libError') || {}).textContent || '',
      };
    });

    const seeded = await st();
    assert.deepEqual(seeded.order, ['Zebra'], 'one row is enough to seed');
    const toastBefore = seeded.toast;

    // A-Z refuses for titles, not for count
    await p.locator('#sortAzQueueBtn').click();
    await p.waitForTimeout(700);
    const az = await st();
    assert.match(az.err, /2 videos with known titles/, 'the A-Z chip names titles as its reason: ' + JSON.stringify(az.err));
    assert.deepEqual(az.order, ['Zebra'], 'a refused A-Z sort leaves the order alone');
    assert.equal(az.az.trim(), 'Sort A to Z', 'a refused A-Z sort does not relabel its chip: ' + JSON.stringify(az.az));
    assert.equal(az.toast, toastBefore, 'a refused A-Z sort leaves no sorted toast: ' + JSON.stringify(az.toast));

    // the length chip refuses for lengths, and says so in its own words
    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(700);
    const len = await st();
    assert.match(len.err, /2 more videos after the current one/, 'the length chip names count as its reason: ' + JSON.stringify(len.err));
    assert.ok(!/titles/.test(len.err), 'the length chip does not borrow the A-Z chip sentence: ' + JSON.stringify(len.err));
    assert.deepEqual(len.order, ['Zebra'], 'a refused length sort leaves the order alone');
    assert.equal(len.len.trim(), 'Sort by length', 'a refused length sort does not relabel its chip: ' + JSON.stringify(len.len));
    assert.equal(len.toast, toastBefore, 'a refused length sort leaves no sorted toast: ' + JSON.stringify(len.toast));

    console.log('ok: az ' + JSON.stringify(az.err.trim()) + ' | length ' + JSON.stringify(len.err.trim())
      + ' | order ' + JSON.stringify(len.order) + ' | chips ' + JSON.stringify([len.az.trim(), len.len.trim()]));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

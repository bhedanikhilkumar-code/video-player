// Round 10001 (worker 5): sorting, measured on a queue that has titles.
//
// Round 10000 recorded that this harness could not measure sorting: rows added offline carry an id and no title, so both
// sort chips were silent no-ops on them. The way in is the app's own backup import - a file with three titled rows, merged
// by the import path, after answering its confirm. Measured here:
//
//   A-Z      reorders Zebra/Apple/Mango to Apple/Mango/Zebra, says "Queue sorted: A to Z" with its Undo, and the chip
//            relabels itself "Sort: A to Z · after current"
//   length   refuses, and the refusal names the true reason - the lengths are unknown on this device - instead of claiming
//            a sort it did not do
//
// The rows carry no durations, which is the state a device is in before anything has played, and that is exactly the state
// the length chip has to answer honestly in.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const ROWS = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];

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

    // The import asks before it merges, then reloads the page to apply what it took.
    // Round 13498 (w4): the import applies in place. A marker on the window survives it and would not survive a
    // reload, so this is the check that would have caught the wait above: if the app reloads again, this guard says so.
    await p.evaluate(() => { window.__vpSameDocument = 'yes'; });
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: ROWS, favourites: [] }), 'utf8') });
    // Round 13498 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const sameDocument = await p.evaluate(() => window.__vpSameDocument === 'yes');
    assert.equal(sameDocument, true, 'the import applied in the document it was driven on, without a reload');

    const titles = () => p.evaluate(() => {
      try { return JSON.parse(localStorage.getItem('vp-library.v1')).queue.map((x) => x.title || x.id); } catch (e) { return null; }
    });
    const seeded = await titles();
    assert.deepEqual(seeded, ['Zebra', 'Apple', 'Mango'], 'the import seeded the queue in file order: ' + JSON.stringify(seeded));

    // A-Z
    await p.locator('#sortAzQueueBtn').scrollIntoViewIfNeeded().catch(() => {});
    await p.locator('#sortAzQueueBtn').click();
    await p.waitForTimeout(700);
    assert.deepEqual(await titles(), ['Apple', 'Mango', 'Zebra'], 'the A-Z chip reorders titled rows');
    const toast = await p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
    assert.ok(/Queue sorted: A to Z/.test(toast), 'the A-Z chip says what it did: ' + JSON.stringify(toast));
    const label = (await p.locator('#sortAzQueueBtn').textContent() || '').trim();
    assert.ok(/A to Z/.test(label), 'the chip relabels itself to the sort it applied: ' + JSON.stringify(label));

    // length: the refusal has to name the real reason
    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(700);
    assert.deepEqual(await titles(), ['Apple', 'Mango', 'Zebra'], 'a refused length sort leaves the order alone');
    const err = await p.evaluate(() => (document.querySelector('#libError') || {}).textContent || '');
    assert.ok(/length/i.test(err), 'the length refusal names lengths as the reason: ' + JSON.stringify(err));
    // A refusal must not leave a claim of the sort behind it: the sentence is absent when it did not sort.
    const after = await p.evaluate(() => (document.querySelector('#vpToast') || {}).textContent || '');
    assert.ok(!/shortest|longest|sorted by length/i.test(after), 'the length refusal claims no sort it did not do: ' + JSON.stringify(after));

    console.log('ok: seeded ' + JSON.stringify(seeded) + ' -> A-Z ' + JSON.stringify(await titles())
      + ' | toast ' + JSON.stringify(toast.trim()) + ' | length refusal ' + JSON.stringify(err.trim()));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

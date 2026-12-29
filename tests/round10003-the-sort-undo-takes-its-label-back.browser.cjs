// Round 10003 (worker 5): what a sort's Undo leaves behind.
//
// The toast under a sort says "Queue sorted: A to Z" and offers "Undo (Alt+Z)", and the chip relabels itself to the sort
// it applied ("Sort: A to Z · after current", "Sort: shortest first · after current"). The chip's mode is remembered in
// vp-qsort5648.v1 so it survives a reload. Those two facts meet at the undo: after Alt+Z the order is back, so a chip
// still claiming a sort - now or after the next reload - would be a label with no effect behind it.
//
// Measured here (390x844, English), on a queue seeded through the backup import with history lengths:
//   A-Z      order back to file order, chip back to "Sort A to Z", toast "Queue restored"
//   length   the same, chip back to "Sort by length", and vp-qsort5648.v1 back to {} so a reload cannot resurrect the claim
//   reload   chip still reads "Sort by length" and the queue is in the order the undo left
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const T = Date.now();
const QUEUE = [{ id: 'aaaaaaaaaaa', title: 'Zebra' }, { id: 'bbbbbbbbbbb', title: 'Apple' }, { id: 'ccccccccccc', title: 'Mango' }];
const HIST = [
  { id: 'aaaaaaaaaaa', title: 'Zebra', ts: T - 3000, dur: 300 },
  { id: 'bbbbbbbbbbb', title: 'Apple', ts: T - 2000, dur: 120 },
  { id: 'ccccccccccc', title: 'Mango', ts: T - 1000, dur: 600 },
];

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
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [], history: HIST }), 'utf8') });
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
        qsort: localStorage.getItem('vp-qsort5648.v1'),
      };
    });

    const seeded = await st();
    assert.deepEqual(seeded.order, ['Zebra', 'Apple', 'Mango'], 'the import seeded the queue in file order');
    assert.equal(seeded.az.trim(), 'Sort A to Z', 'the A-Z chip starts unclaimed: ' + JSON.stringify(seeded.az));
    assert.equal(seeded.len.trim(), 'Sort by length', 'the length chip starts unclaimed: ' + JSON.stringify(seeded.len));

    // A-Z, then its Undo
    await p.locator('#sortAzQueueBtn').click();
    await p.waitForTimeout(700);
    const az = await st();
    assert.deepEqual(az.order, ['Apple', 'Mango', 'Zebra'], 'the A-Z chip sorts');
    assert.match(az.az, /Sort: A to Z/, 'the A-Z chip claims the sort it applied: ' + JSON.stringify(az.az));
    assert.match(az.toast, /Queue sorted: A to Z/, 'the toast offers the undo: ' + JSON.stringify(az.toast));

    await p.keyboard.press('Alt+z');
    await p.waitForTimeout(700);
    const azUndone = await st();
    assert.deepEqual(azUndone.order, ['Zebra', 'Apple', 'Mango'], 'the undo restores the order it found');
    assert.equal(azUndone.az.trim(), 'Sort A to Z', 'the chip takes its claim back with the order: ' + JSON.stringify(azUndone.az));
    assert.match(azUndone.toast, /Queue restored/, 'the toast says what the undo did: ' + JSON.stringify(azUndone.toast));

    // length, then its Undo, then a reload
    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(700);
    const len = await st();
    assert.deepEqual(len.order, ['Apple', 'Zebra', 'Mango'], 'the length chip sorts by the lengths the history carried');
    assert.match(len.len, /Sort: shortest first/, 'the length chip claims its sort: ' + JSON.stringify(len.len));

    await p.keyboard.press('Alt+z');
    await p.waitForTimeout(700);
    const lenUndone = await st();
    assert.deepEqual(lenUndone.order, ['Zebra', 'Apple', 'Mango'], 'the length undo restores the order');
    assert.equal(lenUndone.len.trim(), 'Sort by length', 'the length chip takes its claim back: ' + JSON.stringify(lenUndone.len));
    assert.equal(lenUndone.qsort, '{}', 'the remembered mode is cleared, not left behind: ' + JSON.stringify(lenUndone.qsort));

    await p.reload({ waitUntil: 'domcontentloaded' });
    assert.ok(await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).then(() => true).catch(() => false),
      'round10003-the-sort-undo-takes-its-label-back: the app finished booting (window.__vpMainOk325) - the state this guard reads below is an '
      + 'unbooted page without it, and an unbooted page can satisfy the assertion for the wrong reason');
    await p.waitForTimeout(1500);
    const reloaded = await st();
    assert.equal(reloaded.len.trim(), 'Sort by length', 'a reload does not resurrect a claim the undo withdrew: ' + JSON.stringify(reloaded.len));
    assert.deepEqual(reloaded.order, ['Zebra', 'Apple', 'Mango'], 'the reload keeps the order the undo left');

    console.log('ok: A-Z ' + JSON.stringify(az.order) + ' -> undo ' + JSON.stringify(azUndone.order)
      + ' | length ' + JSON.stringify(len.order) + ' -> undo ' + JSON.stringify(lenUndone.order)
      + ' | qsort ' + JSON.stringify(lenUndone.qsort) + ' | after reload chip ' + JSON.stringify(reloaded.len.trim()));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

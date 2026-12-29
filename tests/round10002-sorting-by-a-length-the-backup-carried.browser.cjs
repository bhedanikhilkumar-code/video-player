// Round 10002 (worker 5): the length chip, measured on lengths a backup actually carried.
//
// Round 10001 could not measure this: a queue row's `dur` is dropped by the import (the merge rebuilds `{id, title, pin,
// why}`), so a seed with durations in the queue imports as rows with no length and the chip correctly refuses.
//
// The lengths a backup does carry are in its history rows - the export writes `dur` on each one and the import rebuilds
// it - and `queueRowDur` reads `lib.hist[].dur` after `infoCache`. So a file with three queue rows and a history row for
// each one is the state a phone is in after those videos have been played here, and it is the state the length sort is
// for.
//
// Measured here (390x844, English):
//   shortest first   Zebra(300) / Apple(120) / Mango(600) -> Apple, Zebra, Mango
//   longest first    the same three -> Mango, Zebra, Apple
// with the toast and the chip label saying which of the two is in force, and no refusal line while it sorts.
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

    // The import asks first, then reloads to apply what it took.
    await p.evaluate(() => { window.vpConfirm = async () => true; });
    await p.locator('#libImportFile').setInputFiles({ name: 'seed.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ queue: QUEUE, favourites: [], history: HIST }), 'utf8') });
    // Round 13498 (w4): the import applies in place - measured by counting documents across a real import, the app
    // no longer reloads - so this waited 25 s for an event that never came and swallowed the timeout. It goes straight
    // to the state it already waits for below.
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 120000 }).catch(() => null);
    await p.waitForTimeout(1500);

    const state = () => p.evaluate(() => {
      const L = JSON.parse(localStorage.getItem('vp-library.v1'));
      return {
        queue: L.queue.map((x) => x.title || x.id),
        rowDur: L.queue.map((x) => (typeof x.dur === 'number' ? x.dur : null)),
        histDur: (L.hist || []).map((x) => x.title + ':' + x.dur),
        toast: (document.querySelector('#vpToast') || {}).textContent || '',
        err: (document.querySelector('#libError') || {}).textContent || '',
        chip: (document.querySelector('#sortLenQueueBtn') || {}).textContent || '',
      };
    });

    const seeded = await state();
    assert.deepEqual(seeded.queue, ['Zebra', 'Apple', 'Mango'], 'the import seeded the queue in file order');
    assert.deepEqual(seeded.histDur.sort(), ['Apple:120', 'Mango:600', 'Zebra:300'], 'the history rows came in with their lengths: ' + JSON.stringify(seeded.histDur));
    // The lengths are the history's, not the rows': the merge drops a queue row's own dur, so nothing here is pinned.
    assert.deepEqual(seeded.rowDur, [null, null, null], 'the queue rows themselves carry no length');

    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(700);
    const short = await state();
    assert.deepEqual(short.queue, ['Apple', 'Zebra', 'Mango'], 'shortest first orders 120, 300, 600');
    assert.match(short.toast, /Queue sorted: shortest first/, 'the chip says which way it sorted: ' + JSON.stringify(short.toast));
    assert.match(short.chip, /Sort: shortest first/, 'the chip relabels to shortest first: ' + JSON.stringify(short.chip));
    assert.equal(short.err.trim(), '', 'a sort that happened reports no refusal: ' + JSON.stringify(short.err));

    await p.locator('#sortLenQueueBtn').click();
    await p.waitForTimeout(700);
    const long = await state();
    assert.deepEqual(long.queue, ['Mango', 'Zebra', 'Apple'], 'longest first orders 600, 300, 120');
    assert.match(long.toast, /Queue sorted: longest first/, 'the second click says longest first: ' + JSON.stringify(long.toast));
    assert.match(long.chip, /Sort: longest first/, 'the chip relabels to longest first: ' + JSON.stringify(long.chip));

    console.log('ok: hist ' + JSON.stringify(short.histDur.sort()) + ' | shortest ' + JSON.stringify(short.queue)
      + ' | longest ' + JSON.stringify(long.queue) + ' | toast ' + JSON.stringify(long.toast.trim()));
    await ctx.close();
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL', (e && e.message || '').split('\n')[0]); process.exit(1); });

// Run with: node tests/round9227-the-queue-rows-pin-order-and-keep-survive-a-reload.browser.cjs
//
// Three controls on the queue that write state: the per-row pin (li.lib-item .pin-chip, aria-pressed), the drag order
// (li.lib-item[draggable], reordered with a real drag) and "Keep next 10" (#qKeepBtn, which trims the queue). Each of
// them writes into vp-library.v1, and the promise is that the queue a person arranged is the queue they get back.
//
// Measured here in two scenarios, both seeded once per tab so a reload cannot re-seed:
//   A: three favourites queued, Beta pinned, Gamma dragged to the top - then reload, and the order and the pin are read
//      again from both storage and the DOM;
//   B: twelve queued rows, "Keep next 10" pressed - then reload, and the trimmed queue is read again.
// The premises are asserted first: the rows really are there, the pin really was unpinned before the click, and the
// queue really had twelve rows before the trim.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8645;
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const file = path.join(root, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
  try {
    const body = fs.readFileSync(file);
    const type = file.endsWith('.html') ? 'text/html; charset=utf-8' : file.endsWith('.js') ? 'application/javascript' : file.endsWith('.png') ? 'image/png' : file.endsWith('.svg') ? 'image/svg+xml' : 'application/octet-stream';
    res.writeHead(200, { 'content-type': type });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
const READ = () => {
  const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
  const rows = [...document.querySelectorAll('li.lib-item')].slice(0, (lib.queue || []).length);
  return {
    queue: (lib.queue || []).map((x) => ({ t: x.title, pin: x.pin === true })),
    dom: rows.map((li) => ({ t: (li.querySelector('.lib-open span span') || {}).textContent || li.dataset.vid, pin: (li.querySelector('.pin-chip') || {}).getAttribute && li.querySelector('.pin-chip').getAttribute('aria-pressed') }))
  };
};
async function boot(browser, seed) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 900 } });
  await context.route('**/*', (r) => r.request().url().startsWith('http://localhost:' + PORT) ? r.continue() : r.abort());
  await context.addInitScript(({ seed }) => {
    if (location.hostname !== 'localhost') return;
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
    if (!sessionStorage.getItem('seeded')) { sessionStorage.setItem('seeded', '1'); localStorage.setItem('vp-library.v1', JSON.stringify(seed)); }
  }, { seed });
  const p = await context.newPage();
  const errors = [];
  p.on('pageerror', (e) => errors.push(String(e).split('\n')[0].slice(0, 140)));
  await p.goto('http://localhost:' + PORT + '/', { waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  return { context, p, errors };
}
const reload = async (p) => {
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1500);
};
(async () => {
  await new Promise((r) => server.listen(PORT, '127.0.0.1', r));
  const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    // A: pin and drag order.
    const a = await boot(browser, { favs: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }, { id: 'ccccccccccc', title: 'Gamma' }], queue: [], hist: [] });
    await a.p.evaluate(() => document.getElementById('favQueueBtn').click());
    await a.p.waitForTimeout(1200);
    const added = await a.p.evaluate(READ);
    assert.deepEqual(added.queue.map((x) => x.t), ['Alpha', 'Beta', 'Gamma'], 'the premise holds: three favourites are queued in order');
    assert.deepEqual(added.queue.map((x) => x.pin), [false, false, false], 'the premise holds: nothing is pinned yet');

    await a.p.locator('li.lib-item .pin-chip').nth(1).click({ timeout: 10000 });
    await a.p.waitForTimeout(900);
    const pinned = await a.p.evaluate(READ);
    assert.equal(pinned.queue[1].pin, true, 'the pin chip pins Beta in the queue (' + JSON.stringify(pinned.queue) + ')');

    const rows = a.p.locator('li.lib-item');
    await rows.nth(2).dragTo(rows.nth(0), { timeout: 15000 });
    await a.p.waitForTimeout(1200);
    const dragged = await a.p.evaluate(READ);
    assert.deepEqual(dragged.queue.map((x) => x.t), ['Gamma', 'Alpha', 'Beta'], 'the drag reorders the queue (' + JSON.stringify(dragged.queue) + ')');
    assert.equal(dragged.queue.find((x) => x.t === 'Beta').pin, true, 'the pin travels with its row through the reorder');

    await reload(a.p);
    const aAfter = await a.p.evaluate(READ);
    assert.deepEqual(aAfter.queue.map((x) => x.t), ['Gamma', 'Alpha', 'Beta'], 'the order survives the reload (' + JSON.stringify(aAfter.queue) + ')');
    assert.equal(aAfter.queue.find((x) => x.t === 'Beta').pin, true, 'the pin survives the reload (' + JSON.stringify(aAfter.queue) + ')');
    assert.deepEqual(aAfter.dom.map((x) => x.t), ['Gamma', 'Alpha', 'Beta'], 'the rows a person sees after the reload are in that order (' + JSON.stringify(aAfter.dom) + ')');
    assert.deepEqual(a.errors, [], 'no page error while pinning, dragging and reloading (' + JSON.stringify(a.errors) + ')');
    await a.context.close();

    // B: Keep next 10.
    const twelve = Array.from({ length: 12 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), title: 'Row ' + (i + 1) }));
    const b = await boot(browser, { favs: [], queue: twelve, hist: [] });
    const twelveUp = await b.p.evaluate(READ);
    assert.equal(twelveUp.queue.length, 12, 'the premise holds: twelve rows are queued (' + twelveUp.queue.length + ')');
    await b.p.evaluate(() => document.getElementById('qKeepBtn').click());
    await b.p.waitForTimeout(1200);
    const trimmed = await b.p.evaluate(READ);
    assert.equal(trimmed.queue.length, 10, 'Keep next 10 leaves ten rows (' + trimmed.queue.length + ')');
    await reload(b.p);
    const bAfter = await b.p.evaluate(READ);
    assert.equal(bAfter.queue.length, 10, 'the trimmed queue survives the reload (' + bAfter.queue.length + ')');
    assert.deepEqual(bAfter.queue.map((x) => x.t), trimmed.queue.map((x) => x.t), 'and it is the same ten rows (' + JSON.stringify(bAfter.queue.map((x) => x.t)) + ')');
    assert.deepEqual(b.errors, [], 'no page error while trimming and reloading (' + JSON.stringify(b.errors) + ')');
    await b.context.close();

    console.log('ok: pin ' + JSON.stringify(aAfter.queue) + ' and keep ' + bAfter.queue.length + ' rows, both as arranged after a reload');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

// Run with: node tests/round9228-the-queue-pin-protects-a-row-and-does-not-reorder-playback.browser.cjs
//
// A control called pin has to mean something about what happens next. In this app the queue's pin is documented in its
// own words - the chip's aria-label is "Pin in the queue", and the toast after a click is "Pinned in the queue -
// clean-up chips keep it." - so the claim is protection from the bulk clean-up chips, not priority in playback. The
// favourites and Watch later pins are the ones that float to the top (round 94).
//
// This measures the claim rather than trusting the sentence, in two parts:
//   1. playback: with row 2 pinned and nothing playing, Next plays the first row, then the second - the pin does not
//      pull its row forward;
//   2. protection: on a twelve-row queue with row 11 pinned, "Keep next 10" leaves eleven rows - the ten it keeps plus
//      the pinned one - and after a reload the same eleven are there with the pin intact.
// The premises are asserted first: the rows are queued, nothing is playing, and the pinned row is really past the cut.
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const PORT = 8647;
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
  const current = rows.findIndex((li) => li.classList.contains('is-current'));
  return {
    queue: (lib.queue || []).map((x) => ({ t: x.title, pin: x.pin === true })),
    current: current >= 0 ? (rows[current].querySelector('.lib-open span span') || {}).textContent : null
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
    // Part 1: playback order.
    const a = await boot(browser, { favs: [], queue: [{ id: 'aaaaaaaaaaa', title: 'Alpha' }, { id: 'bbbbbbbbbbb', title: 'Beta' }, { id: 'ccccccccccc', title: 'Gamma' }], hist: [] });
    const before = await a.p.evaluate(READ);
    assert.equal(before.queue.length, 3, 'the premise holds: three rows are queued');
    assert.equal(before.current, null, 'the premise holds: nothing is playing');
    // Pin the THIRD row: if a pin meant "plays first", Next would jump to Gamma, so the second Next landing on Beta
    // is the reading that tells the two meanings apart. Pinning row 2 would have made both meanings agree.
    await a.p.locator('li.lib-item .pin-chip').nth(2).click({ timeout: 10000 });
    await a.p.waitForTimeout(800);
    const pinned = await a.p.evaluate(READ);
    assert.equal(pinned.queue[2].pin, true, 'the premise holds: the third row is pinned (' + JSON.stringify(pinned.queue) + ')');

    await a.p.evaluate(() => document.getElementById('nextBtn').click());
    await a.p.waitForTimeout(2000);
    const firstPlay = await a.p.evaluate(READ);
    assert.equal(firstPlay.current, 'Alpha', 'Next starts at the first row, not the pinned one (' + JSON.stringify(firstPlay) + ')');

    await a.p.evaluate(() => document.getElementById('nextBtn').click());
    await a.p.waitForTimeout(2000);
    const secondPlay = await a.p.evaluate(READ);
    assert.equal(secondPlay.current, 'Beta', 'the second Next moves to the second row, not the pinned third (' + JSON.stringify(secondPlay) + ')');
    await reload(a.p);
    const aAfter = await a.p.evaluate(READ);
    assert.equal(aAfter.queue.find((x) => x.t === 'Gamma').pin, true, 'the pin is still on the third row after the reload');
    assert.deepEqual(a.errors, [], 'no page error while pinning and playing (' + JSON.stringify(a.errors) + ')');
    await a.context.close();

    // Part 2: the pin's documented effect - a clean-up chip keeps the pinned row.
    const twelve = Array.from({ length: 12 }, (_, i) => ({ id: 'q' + String(i).padStart(10, '0'), title: 'Row ' + (i + 1) }));
    twelve[10].pin = true;   // row 11, past the ten the trim keeps
    const b = await boot(browser, { favs: [], queue: twelve, hist: [] });
    const twelveUp = await b.p.evaluate(READ);
    assert.equal(twelveUp.queue.length, 12, 'the premise holds: twelve rows are queued');
    assert.equal(twelveUp.queue[10].pin, true, 'the premise holds: the eleventh row is pinned, past the ten a trim keeps');
    await b.p.evaluate(() => document.getElementById('qKeepBtn').click());
    await b.p.waitForTimeout(1200);
    const trimmed = await b.p.evaluate(READ);
    assert.equal(trimmed.queue.length, 11, 'Keep next 10 keeps the ten and the pinned row beyond them (' + JSON.stringify(trimmed.queue.map((x) => x.t)) + ')');
    assert.equal(trimmed.queue.some((x) => x.t === 'Row 11' && x.pin === true), true, 'the pinned row is the one that survived the trim (' + JSON.stringify(trimmed.queue) + ')');
    await reload(b.p);
    const bAfter = await b.p.evaluate(READ);
    assert.equal(bAfter.queue.length, 11, 'the eleven rows survive the reload (' + bAfter.queue.length + ')');
    assert.equal(bAfter.queue.some((x) => x.t === 'Row 11' && x.pin === true), true, 'and the pinned row is still there, still pinned');
    assert.deepEqual(b.errors, [], 'no page error while trimming and reloading (' + JSON.stringify(b.errors) + ')');
    await b.context.close();

    console.log('ok: Next played Alpha then Beta with the third row pinned, and Keep next 10 kept 11 rows because Row 11 is pinned');
  } finally { await browser.close(); server.close(); }
})().catch((e) => { console.error('FAIL: ' + (e && e.message || e)); process.exitCode = 1; });

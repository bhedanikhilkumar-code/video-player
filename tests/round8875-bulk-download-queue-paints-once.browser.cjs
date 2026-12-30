// Round (w15): a bulk enqueue still builds the download list once per press.
//
// The guard held every request open and counted how often one Queue links click rebuilt the list. Round 13968 made that press open each
// link before it queues the row, so with every request held open no row was ever queued: the count was 0, not 1, and the guard failed on
// its own premise. The lookups answer now and the claim is the one it always made - one rebuild per press, twenty rows in order.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  let seq = 0;
  await p.route('https://vp-downloader.onrender.com/**', (route) => {
    const u = new URL(route.request().url()).pathname;
    if (u === '/tasks' && route.request().method() === 'POST') {
      let b = null; try { b = route.request().postDataJSON(); } catch (e) {}
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: (b && b.type === 'info' ? 'i' : 'd') + (++seq) }) });
    }
    if (/^\/tasks\/i\d+$/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'done', progress: 100, result: { title: 'Clip', formats: [{ kind: 'video', url: '/files/x', label: 'video' }], items: [] }, file: '/files/x', name: 'x.mp4' }) });
    if (/^\/tasks\/d\d+$/.test(u)) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'running', progress: 0 }) });
    return route.fulfill({ status: 404, body: '{}' });
  });
  await boot();
  if (await p.locator('#dl').evaluate((el) => el.classList.contains('sec-collapsed'))) await p.locator('#dl .sec-toggle').click();
  const queue = async (from, to) => {
    await p.locator('#dlUrl').fill(Array.from({ length: to - from + 1 }, (_, i) => `https://host-${from + i}.example/clip.mp4`).join(' '));
    await p.evaluate(() => {
      const q = document.getElementById('dlQ'), prop = Object.getOwnPropertyDescriptor(Element.prototype, 'innerHTML');
      window.__paints = 0;
      Object.defineProperty(q, 'innerHTML', { configurable: true, get() { return prop.get.call(this); }, set(v) { window.__paints++; return prop.set.call(this, v); } });
    });
    await p.evaluate(() => document.getElementById('dlQAllBtn').click());
    await p.waitForFunction((n) => document.querySelectorAll('#dlQ li').length >= n, to, { timeout: 25000 });
    return p.evaluate(() => { delete document.getElementById('dlQ').innerHTML; return window.__paints; });
  };
  assert.equal(await queue(1, 10), 1, 'starting a bulk queue builds the list once');
  assert.equal(await queue(11, 20), 1, 'adding to a running queue builds it once');
  const rows = await p.locator('#dlQ .l').allTextContents();
  assert.deepEqual(rows, Array.from({ length: 20 }, () => 'Video - Clip'), 'twenty rows, each named by the lookup the batch made');
  const status = await p.locator('#dlQ .st').allTextContents();
  assert.equal(status[0], 'Downloading 0%');
  assert.ok(status.slice(1).every((s) => s === 'Waiting'), 'and the other nineteen wait');
  console.log('PASS bulk enqueue renders once, in order, whether the first download starts or is already running');
}).catch((e) => { console.error(e); process.exitCode = 1; });

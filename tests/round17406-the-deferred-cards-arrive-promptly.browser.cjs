// GUARD-BUDGET: 120 s - one page load at 4x and a wait for the eleven deferred cards; measured 30 to 45 s on this box in
// the lane's own runs at 2027-01-01 05:43, with other lanes' browsers beside it. The number is the measurement plus a margin.
// Round 17406 (w14): the deferred cards arrive promptly instead of when the browser next idles.
//
// Round 17266 moved eleven card builders off the boot and onto requestIdleCallback with a 2 s timeout each. At 4x that
// spreads them: the eleven cards arrived 6,160 and 6,990 ms AFTER the load event, so a person scrolling to those cards on a
// slow device met empty space. Each builder's idle deadline is now 250 ms, which bounds the wait; measured after the round
// the eleven arrive 4,650 ms after the load event.
//
// The guard loads at 4x and reads the clock the page itself gives it: the load event, then the moment the last of the
// eleven cards exists. A card that never arrives fails here, and so does a run where they arrive late.
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = (() => {
  for (const t of ['playwright', process.env.VP_PLAYWRIGHT].filter(Boolean)) { try { return require(t); } catch (e) {} }
  console.error('skip: playwright is not installed on this box and VP_PLAYWRIGHT names nothing usable');
  process.exit(2);
})();
const root = process.env.VP_ROOT || path.resolve(__dirname, '..');
const IDS = ['wavSamples555', 'audioExcerpt549', 'playbackCues509', 'localCompare445', 'frameMarkup490',
  'actCalCard', 'offlineShelf432', 'startCard', 'themeLab538', 'searchBuilder487', 'clipCut277'];
const CEILING = 6000;
(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : f.endsWith('.js') ? 'application/javascript' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage'] });
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
  await ctx.route('**/*', (r) => r.request().url().startsWith(origin) ? r.continue() : r.abort());
  const p = await ctx.newPage(); p.setDefaultTimeout(90000);
  const cdp = await ctx.newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  await p.addInitScript(() => {
    window.__q = { load: null };
    window.addEventListener('load', () => { window.__q.load = performance.now(); }, { once: true });
  });
  try {
    await p.goto(origin + '/', { waitUntil: 'load', timeout: 90000 });
    const after = await p.evaluate(async (ids) => {
      const L = ids;
      for (let i = 0; i < 2000; i++) {
        if (L.every((id) => !!document.getElementById(id))) return Math.round(performance.now() - window.__q.load);
        await new Promise((r) => setTimeout(r, 25));
      }
      return -1;
    }, IDS);
    const cards = await p.evaluate((ids) => ids.map((id) => { const d = document.getElementById(id); return { id, nodes: d ? d.getElementsByTagName('*').length : 0 }; }), IDS);
    const empty = cards.filter((c) => c.nodes <= 1).map((c) => c.id);
    console.log('deferred cards: last one present ' + after + ' ms after the load event (ceiling ' + CEILING + '), empty: ' + (empty.length ? empty.join(', ') : 'none'));
    assert.deepEqual(empty, [], 'a deferred card arrived empty');
    assert.ok(after >= 0, 'a deferred card never arrived');
    assert.ok(after <= CEILING, 'the deferred cards took ' + after + ' ms after load, ceiling ' + CEILING);
    console.log('PASS round 17406');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17406: ' + (e && e.message)); process.exit(1); });

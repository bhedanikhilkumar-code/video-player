// GUARD-BUDGET: 90 s - one page load, a five second settle, one file open and one invariant pass; measured 12 to 16 s on
// this box in the lane's own runs at 2027-01-01 05:08. The number is the measurement plus a margin.
// Round 17385 (w14): opening the first file does not lay the page out once per mutation batch.
//
// Measured on the tip before the round (2027-01-01, app-1.8a08b9646d.js, 1x): from the file input's change event to the
// video's loadedmetadata 3,447 ms, with 201 getBoundingClientRect calls costing 2,738 ms - 118 of them from the aria-hidden
// pass, which ran on every mutation batch. With the round: 1,594 ms and 215 ms of rects. The rect time is the pin that does
// not drift with the box's mood; the open's own budget is loose on purpose.
//
// The guard opens the file and reads the two events the app itself fires, then checks the pass's own invariant - a host that
// is aria-hidden holds no drawn focusable control - so a round that bought the time by not doing the work fails here.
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
const CEILING = 3000, RECT_CEILING = 900;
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
  const p = await ctx.newPage(); p.setDefaultTimeout(60000);
  await p.addInitScript(() => {
    window.__o = { change: null, meta: null, rectMs: 0, rects: 0 };
    const orig = Element.prototype.getBoundingClientRect;
    Element.prototype.getBoundingClientRect = function () {
      const t = performance.now();
      const r = orig.call(this);
      if (window.__o.change !== null && window.__o.meta === null) { window.__o.rectMs += performance.now() - t; window.__o.rects++; }
      return r;
    };
    document.addEventListener('change', (e) => {
      if (!e.target || e.target.id !== 'lpFile') return;
      window.__o.change = performance.now();
      const v = document.querySelector('#lpVideo');
      if (v) v.addEventListener('loadedmetadata', () => { window.__o.meta = performance.now(); }, { once: true });
    }, true);
  });
  try {
    await p.goto(origin + '/', { waitUntil: 'load', timeout: 60000 });
    await p.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=17385', { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await p.waitForTimeout(5000);
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.click('#lpPickBtn')]);
    await fc.setFiles(path.join(root, 'tests/fixtures/w30-two-seconds.webm'));
    await p.waitForFunction(() => window.__o.meta !== null, null, { timeout: 40000 });
    const o = await p.evaluate(() => ({ change: window.__o.change, meta: window.__o.meta, rectMs: Math.round(window.__o.rectMs), rects: window.__o.rects, rs: document.querySelector('#lpVideo').readyState }));
    const open = Math.round(o.meta - o.change);
    const bad = await p.evaluate(() => {
      const out = [];
      for (const h of document.querySelectorAll('[aria-hidden="true"]')) {
        for (const el of h.querySelectorAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) { out.push(h.id || h.className || h.tagName); break; }
        }
      }
      return out;
    });
    console.log('open: change to loadedmetadata ' + open + ' ms (ceiling ' + CEILING + '), ' + o.rects + ' layout reads costing ' + o.rectMs + ' ms (ceiling ' + RECT_CEILING + '), readyState ' + o.rs + ', hosts still hiding a drawn control: ' + (bad.length ? bad.join(', ') : 'none'));
    assert.ok(o.rs >= 2, 'the file did not open');
    assert.deepEqual(bad, [], 'a host is aria-hidden and holds a drawn focusable control');
    assert.ok(o.rectMs <= RECT_CEILING, 'the first open spent ' + o.rectMs + ' ms in layout reads, ceiling ' + RECT_CEILING);
    assert.ok(open <= CEILING, 'the first open took ' + open + ' ms, ceiling ' + CEILING);
    console.log('PASS round 17385');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17385: ' + (e && e.message)); process.exit(1); });

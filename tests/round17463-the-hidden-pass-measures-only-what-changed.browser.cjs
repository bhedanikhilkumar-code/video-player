// GUARD-BUDGET: 90 s - one page load, one file open, a four second settle and three clicks; measured 18 to 22 s on this
// box in the lane's own runs at 2027-01-01 07:53. The number is the measurement plus a margin.
// Round 17463 (w14): a batch measures only the hidden hosts it can have changed, not every one on the page.
//
// The aria-hidden pass measured a bounding rect for the first focusable control inside every hidden host, for every
// mutation batch that touched one. In the app-wide census of 28 clicks that was 176 rect reads for 478 ms - the biggest
// line in it. Round 17385 stopped the batch running the pass for mutations that cannot change the answer; this round stops
// the pass walking hosts the batch never touched. The load-time call and the one-second sweep still walk the whole
// document, so a host that becomes drawn is still repaired.
//
// The guard clicks ten controls and counts the rect reads that come from the pass itself (its stack names `drawn`), then
// checks the pass's own invariant - no aria-hidden host holds a drawn focusable control.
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
const CEILING = 35;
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
  try {
    await p.goto(origin + '/', { waitUntil: 'load', timeout: 60000 });
    await p.evaluate(() => { localStorage.setItem('vp-tour.v1', '1'); if (!localStorage.getItem('vp-prefs.v1')) localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto(origin + '/?cb=17463', { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.click('#lpPickBtn')]);
    await fc.setFiles(path.join(root, 'tests/fixtures/w30-two-seconds.webm'));
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 60000 });
    await p.waitForTimeout(4000);
    const out = await p.evaluate(async () => {
      const seen = { drawn: 0, all: 0 };
      const gb = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () {
        seen.all++;
        if ((new Error()).stack.indexOf('drawn') >= 0) seen.drawn++;
        return gb.call(this);
      };
      const list = [...document.querySelectorAll('button[id], [role="button"][id]')]
        .filter((b) => b.getClientRects().length && !b.disabled && !/clear|delete|forget|reset|remove|wipe/i.test(b.id))
        .slice(0, 10).map((b) => b.id);
      for (const id of list) { const d = document.getElementById(id).closest('details'); if (d && !d.open) d.open = true; }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      seen.drawn = 0; seen.all = 0;
      for (const id of list) {
        const b = document.getElementById(id);
        if (!b) continue;
        b.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      await new Promise((r) => setTimeout(r, 150));
      const bad = [];
      for (const h of document.querySelectorAll('[aria-hidden="true"]')) {
        for (const el of h.querySelectorAll("button, a[href], input, select, textarea, [tabindex]:not([tabindex='-1'])")) {
          const r = gb.call(el);
          if (r.width > 0 && r.height > 0) { bad.push(h.id || h.className || h.tagName); break; }
        }
      }
      return { drawn: seen.drawn, all: seen.all, bad };
    });
    console.log('ten controls clicked: the aria-hidden pass read ' + out.drawn + ' rects (all rects ' + out.all + ', ceiling ' + CEILING + '); hosts still hiding a drawn control: ' + (out.bad.length ? out.bad.join(', ') : 'none'));
    assert.deepEqual(out.bad, [], 'a host is aria-hidden and holds a drawn focusable control');
    assert.ok(out.drawn <= CEILING, 'the pass read ' + out.drawn + ' rects for ten clicks, ceiling ' + CEILING);
    console.log('PASS round 17463');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17463: ' + (e && e.message)); process.exit(1); });

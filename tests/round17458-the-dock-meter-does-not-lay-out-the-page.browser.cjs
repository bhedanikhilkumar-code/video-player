// GUARD-BUDGET: 90 s - one page load, one file open and three viewport resizes; measured 20 to 25 s on this box in the
// lane's own runs at 2027-01-01 07:37. The number is the measurement plus a margin.
// Round 17458 (w14): the dock's size meter does not lay the page out to find out how big the dock is.
//
// meterDock3353 measured the dock with offsetHeight and offsetWidth inside its ResizeObserver, so every fire forced the
// whole page to lay out: nine fires cost 465 ms in the app-wide census, the heaviest single caller in it. The observer's
// own entry carries the border box, which is what those two properties report, so the callback reads nothing from layout.
//
// The guard counts the dock's own offsetWidth/offsetHeight reads while the viewport is resized three times, and then checks
// the two custom properties still name the dock's real size - a round that bought the time by recording the wrong number
// fails here.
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
    await p.goto(origin + '/?cb=17458', { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.click('#lpPickBtn')]);
    await fc.setFiles(path.join(root, 'tests/fixtures/w30-two-seconds.webm'));
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 60000 });
    await p.waitForTimeout(4000);
    await p.evaluate(() => {
      window.__dock = { w: 0, h: 0 };
      const dw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
      const dh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { if (this.id === 'playerDock') window.__dock.w++; return dw.get.call(this); } });
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { if (this.id === 'playerDock') window.__dock.h++; return dh.get.call(this); } });
    });
    for (const [w, h] of [[380, 820], [400, 860], [390, 844]]) {
      await p.setViewportSize({ width: w, height: h });
      await p.waitForTimeout(250);
    }
    const reads = await p.evaluate(() => ({ w: window.__dock.w, h: window.__dock.h }));
    const vars = await p.evaluate(() => {
      const st = document.documentElement.style;
      const d = document.getElementById('playerDock');
      return { hVar: st.getPropertyValue('--vp-dock-h').trim(), wVar: st.getPropertyValue('--vp-dock-w').trim(),
        hReal: d ? d.offsetHeight : -1, wReal: d ? d.offsetWidth : -1 };
    });
    console.log('dock meter: ' + reads.w + ' offsetWidth and ' + reads.h + ' offsetHeight reads during three resizes; --vp-dock-h says ' + vars.hVar + ' and the dock is ' + vars.hReal + ' px tall, --vp-dock-w says ' + vars.wVar + ' and it is ' + vars.wReal + ' px wide');
    assert.ok(vars.hReal > 0, 'the dock is not on the page');
    // the observer's border box is fractional where offsetHeight/offsetWidth round, so the recorded size is compared with a
    // pixel of slack rather than exactly; a number that names a different dock still fails.
    assert.ok(Math.abs(parseFloat(vars.hVar) - vars.hReal) <= 1, 'the recorded dock height ' + vars.hVar + ' does not name the dock at ' + vars.hReal + ' px');
    assert.ok(Math.abs(parseFloat(vars.wVar) - vars.wReal) <= 1, 'the recorded dock width ' + vars.wVar + ' does not name the dock at ' + vars.wReal + ' px');
    assert.equal(reads.w, 0, 'the dock meter still read offsetWidth');
    assert.equal(reads.h, 0, 'the dock meter still read offsetHeight');
    console.log('PASS round 17458');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17458: ' + (e && e.message)); process.exit(1); });

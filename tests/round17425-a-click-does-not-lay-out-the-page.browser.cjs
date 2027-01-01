// GUARD-BUDGET: 90 s - one page load, one file open and two clicks; measured 15 to 20 s on this box in the lane's own runs
// at 2027-01-01 05:56. The number is the measurement plus a margin.
// Round 17425 (w14): a click does not lay the whole page out to find out whether a control names a key.
//
// The keyboard-shortcut annotator read `e.innerText` for every control it examined. innerText forces layout, and this page
// holds ~9,800 nodes, so one read cost ~45 ms at 1x: the channel-quality chip's click measured 253, 283 and 312 ms of
// innerText across three runs - the whole of the 264 ms the click was known to cost. The annotator now reads textContent,
// which is the same words without the layout.
//
// The guard clicks the chip three times with the page laid out and measures the layout reads those clicks cause, then checks the
// annotator still did its work: a control that names a key still carries data-r15461.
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
const CEILING = 100, MARKED = 1, READS = 1;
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
    await p.goto(origin + '/?cb=17425', { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.click('#lpPickBtn')]);
    await fc.setFiles(path.join(root, 'tests/fixtures/w30-two-seconds.webm'));
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 60000 });
    await p.waitForTimeout(2500);
    const out = await p.evaluate(async () => {
      const lay = { it: 0, rect: 0, n: 0 };
      const d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'innerText');
      Object.defineProperty(HTMLElement.prototype, 'innerText', { configurable: true, get() { const t = performance.now(); const v = d.get.call(this); lay.it += performance.now() - t; lay.n++; return v; }, set(v) { d.set.call(this, v); } });
      const gb = Element.prototype.getBoundingClientRect;
      Element.prototype.getBoundingClientRect = function () { const t = performance.now(); const r = gb.call(this); lay.rect += performance.now() - t; return r; };
      const btn = document.getElementById('chQualBtn');
      const host = btn.closest('details'); if (host && !host.open) host.open = true;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      lay.it = 0; lay.rect = 0; lay.n = 0;
      for (let i = 0; i < 3; i++) {
        btn.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      }
      return { layoutMs: Math.round(lay.it + lay.rect), innerTextMs: Math.round(lay.it), innerTextReads: lay.n, rectMs: Math.round(lay.rect),
        marked: document.querySelectorAll('[data-r15461]').length, text: btn.textContent.trim() };
    });
    console.log('quality chip click: ' + out.layoutMs + ' ms of layout reads (' + out.innerTextReads + ' innerText reads, ' + out.innerTextMs + ' ms; rects ' + out.rectMs + ' ms), annotator marked ' + out.marked + ' controls, chip reads "' + out.text + '"');
    assert.ok(out.marked >= MARKED, 'the annotator marked only ' + out.marked + ' controls, expected at least ' + MARKED);
    assert.ok(out.innerTextReads <= READS, 'the clicks made ' + out.innerTextReads + ' innerText reads, ceiling ' + READS);
    assert.ok(out.layoutMs <= CEILING, 'the clicks spent ' + out.layoutMs + ' ms in layout reads, ceiling ' + CEILING);
    console.log('PASS round 17425');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17425: ' + (e && e.message)); process.exit(1); });

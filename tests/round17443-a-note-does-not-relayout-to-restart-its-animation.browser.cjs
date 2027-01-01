// GUARD-BUDGET: 90 s - one page load, one file open and three clicks; measured 15 to 20 s on this box in the lane's own
// runs at 2027-01-01 06:25. The number is the measurement plus a margin.
// Round 17443 (w14): raising a note does not lay the whole page out to restart an animation.
//
// Every note restarted its entrance animation by removing the class and reading offsetWidth, and again for its drain bar.
// That read forces a synchronous layout of a page that holds ~9,800 nodes: in the app-wide census of 28 clicks the note
// path was the biggest single cost - 747 ms in the note's lift plus 506 ms in its paint, about 40 ms for every click that
// says something. The animation is restarted through the element's own animations now, with no layout read.
//
// The guard counts the note's own offsetWidth reads while three notes are raised, and checks the note still says its
// sentence: a round that bought the time by not raising the note fails here. offsetHeight is printed but not pinned - the
// note's own lift still measures its height, which is a separate cost from the animation restart this round is about.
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
    await p.goto(origin + '/?cb=17443', { waitUntil: 'load', timeout: 60000 });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    const [fc] = await Promise.all([p.waitForEvent('filechooser', { timeout: 20000 }), p.click('#lpPickBtn')]);
    await fc.setFiles(path.join(root, 'tests/fixtures/w30-two-seconds.webm'));
    await p.waitForFunction(() => { const v = document.querySelector('#lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 60000 });
    await p.waitForTimeout(2000);
    const out = await p.evaluate(async () => {
      const seen = { toastWidth: 0, toastHeight: 0 };
      const dw = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
      const dh = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');
      Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get() { if (this.id === 'vpToast') seen.toastWidth++; return dw.get.call(this); } });
      Object.defineProperty(HTMLElement.prototype, 'offsetHeight', { configurable: true, get() { if (this.id === 'vpToast') seen.toastHeight++; return dh.get.call(this); } });
      const btn = document.getElementById('chQualBtn');
      const host = btn.closest('details'); if (host && !host.open) host.open = true;
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      seen.toastWidth = 0; seen.toastHeight = 0;
      let said = '';
      for (let i = 0; i < 3; i++) {
        btn.click();
        await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
        const t = document.getElementById('vpToast');
        if (t && t.classList.contains('show')) said = (t.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80);
      }
      return { width: seen.toastWidth, height: seen.toastHeight, said };
    });
    console.log('notes raised 3 times: the note read its own offsetWidth ' + out.width + ' times and offsetHeight ' + out.height + ' times; the last note said "' + out.said + '"');
    assert.ok(out.said && out.said.length > 3, 'the note did not say its sentence');
    assert.equal(out.width, 0, 'the note still forced a layout by reading offsetWidth');
    console.log('PASS round 17443');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('FAIL round 17443: ' + (e && e.message)); process.exit(1); });

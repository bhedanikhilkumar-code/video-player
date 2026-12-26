// GUARD-BUDGET: 60 s - two page loads with a seeded queue and shelf; measured 22 s on this box 2026-12-26
// Round w17: after a row is removed, the keyboard lands on a safe control, so a second press cannot delete another row.
//
// Measured today: removing the first queue row moved focus onto the NEXT row's Remove chip, and a second Enter 80 ms later
// removed that row too - one intent, two deletions. The shelf did the same after round 14448 put focus on the next row's
// Hide. This pins the keyboard landing on the row's own open/title control instead.
//
// Honest limit: a browser's key auto-repeat cannot be produced from this harness, so the `ev.repeat` swallow in the bundle
// is not measured here - it is checked by hand (hold Enter on a Remove chip: one row goes, the rest stay). What is measured
// is the part that made a plain second press destructive: where the focus lands.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LIB = { queue: [{ id: 'aaaaaaaaaaa', title: 'First clip' }, { id: 'bbbbbbbbbbb', title: 'Second clip' }, { id: 'ccccccccccc', title: 'Third clip' }], later: [], favs: [], playlists: [] };
const HIST = {}; ['alpha.mp4', 'beta.mp4', 'gamma.mp4'].forEach((n, i) => { HIST['file:' + n + '|' + (100 + i) + '|179823129210' + i] = { p: 1, t: 1798231353 + i, d: 60, n: n, pf: 'aa' + i }; });
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const measured = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
    await ctx.addInitScript(({ lib, hist }) => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
      localStorage.setItem('vp-lphist.v1', JSON.stringify(hist));
    }, { lib: LIB, hist: HIST });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    for (const target of [{ list: '#queueList', chip: '.lib-act', what: 'queue Remove' }, { list: '#lpRecs505', chip: '.pl-del', what: 'shelf Hide' }]) {
      const rowsBefore = await p.evaluate((sel) => document.querySelectorAll(sel + ' .lib-item, ' + sel + ' .pl-item').length, target.list);
      await p.locator(target.list + ' ' + target.chip).first().focus();
      await p.keyboard.press('Enter');
      await p.waitForTimeout(120);
      const mid = await p.evaluate((sel) => {
        const a = document.activeElement;
        return { tag: a ? a.tagName : null, cls: a ? (a.className || '') : '', label: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 40) : null,
          rows: document.querySelectorAll(sel + ' .lib-item, ' + sel + ' .pl-item').length };
      }, target.list);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(800);
      const after = await p.evaluate((sel) => ({ rows: document.querySelectorAll(sel + ' .lib-item, ' + sel + ' .pl-item').length }), target.list);
      console.log(target.what + ': rows ' + rowsBefore + ' -> ' + mid.rows + ' -> ' + after.rows + ', focus after the first press: ' + mid.tag + '.' + mid.cls + ' (' + mid.label + ')');
      assert.equal(mid.rows, rowsBefore - 1, target.what + ': the first press did not remove exactly one row');
      assert.ok(!/lib-act|pl-del/.test(mid.cls), target.what + ': focus landed on the destructive chip (' + mid.cls + ')');
      assert.equal(after.rows, mid.rows, target.what + ': a second press removed another row (' + mid.rows + ' -> ' + after.rows + ')');
      measured.push({ target: target.what, focus: mid.tag + '.' + mid.cls, rows: rowsBefore + '->' + after.rows });
    }
    await ctx.close();
    console.log('PASS a removal leaves the keyboard on a safe control: ' + JSON.stringify(measured));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });

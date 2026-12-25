// GUARD-BUDGET: 90 s - it boots the page once and opens eleven panels; measured 36 s on this box 2026-12-25
// Round w30: a panel that opens takes the next Tab.
//
// Round 12454 gave each of these buttons a region of its own: the chip says "expanded", the panel is a
// role="region" named by the chip. What it did not do is put the panel where the keyboard goes next. The panels
// are inserted after the whole row, so after "Storage check" the next Tab landed on "Today's recap" - measured on
// the base, 10 of these 11 panels skipped their own content, and only plPastePanel (inserted beside its button)
// did not.
//
// The repair focuses the panel when it opens, the way the page's own section links hand focus to the section they
// name. This guard drives every pair the app declares and requires the next Tab to land inside the panel that just
// opened. On the base it is red for ten of the eleven.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const PAIRS = [['plPasteBtn', 'plPastePanel'], ['hxBtn', 'hxPanel'], ['calBtn', 'calPanel'], ['tidyBtn', 'tidyPanel'],
  ['storChkBtn', 'storChkPanel'], ['recapBtn', 'recapPanel'], ['wrecapBtn', 'wrecapPanel'], ['mrecapBtn', 'mrecapPanel'],
  ['arecapBtn', 'arecapPanel'], ['binBtn', 'binPanel'], ['selBtn', 'selPanel']];

(async () => {
  const srv = http.createServer((q, r) => {
    try {
      const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream');
      r.end(fs.readFileSync(f));
    } catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res, rej) => { srv.once('error', rej); srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)); });
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  try {
    const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' });
    await ctx.addInitScript(() => {
      if (location.hostname !== '127.0.0.1') return;
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en' }));
      const mk = (n, t) => ({ id: ('vid' + n).padStart(11, '0').slice(0, 11), title: t + ' ' + n, ts: Date.now() - n * 60000 });
      const lib = { favs: [], later: [], queue: [], hist: [] };
      for (let i = 0; i < 10; i++) lib.favs.push(mk(i, 'Favourite'));
      for (let i = 0; i < 6; i++) lib.later.push(mk(2000 + i, 'Later'));
      for (let i = 0; i < 5; i++) lib.hist.push(mk(4000 + i, 'History'));
      localStorage.setItem('vp-library.v1', JSON.stringify(lib));
    });
    const p = await ctx.newPage();
    p.setDefaultTimeout(30000);
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(1200);
    // the panels live in cards a person may have folded; open them so the chips are on screen
    await p.evaluate(() => {
      document.querySelectorAll('details:not([open])').forEach((d) => { d.open = true; });
      document.querySelectorAll('.sec-toggle[aria-expanded="false"]').forEach((b) => { try { b.click(); } catch (e) {} });
    });
    await p.waitForTimeout(2000);

    const skipped = [];
    for (const [btnId, panelId] of PAIRS) {
      if (!(await p.locator('#' + btnId).count())) continue;
      await p.locator('#' + btnId).scrollIntoViewIfNeeded();
      await p.locator('#' + btnId).click();
      await p.waitForTimeout(400);
      const open = await p.evaluate((id) => { const e = document.getElementById(id); return !!e && !e.hidden && e.getBoundingClientRect().height > 0; }, panelId);
      assert.ok(open, btnId + ' opens ' + panelId);
      await p.keyboard.press('Tab');
      const landed = await p.evaluate((id) => {
        const a = document.activeElement;
        return { id: (a && (a.id || a.tagName)) || '', inside: !!(a && a.closest && a.closest('#' + id)) };
      }, panelId);
      if (!landed.inside) skipped.push(btnId + ' -> ' + landed.id);
      try { await p.locator('#' + btnId).click(); } catch (e) {}
      await p.waitForTimeout(150);
    }
    console.log('panels whose next Tab skipped them: ' + JSON.stringify(skipped));
    assert.deepEqual(skipped, [], 'every panel that opens takes the next Tab');
    console.log('PASS a panel that opens takes the next Tab');
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error('GUARD FAILED: ' + (e && e.message)); process.exit(1); });

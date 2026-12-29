// GUARD-BUDGET: 60 s - two page loads with a seeded shelf; measured 20 s on this box 2026-12-26
// Round w17: hiding a shelf row keeps the keyboard where the row was.
//
// Measured today: pressing Hide on a row deletes the button that had focus, so document.activeElement became <body> and a
// keyboard user had to tab in from the top of the page again. The row's own status line ("Hidden. It returns if you play it
// again.") was already announced; the keyboard was the part that was dropped.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const srv = http.createServer((q, r) => {
    try { const f = path.join(root, new URL(q.url, 'http://local').pathname.replace(/^\//, '') || 'index.html');
      r.setHeader('Content-Type', f.endsWith('.html') ? 'text/html' : 'application/octet-stream'); r.end(fs.readFileSync(f)); }
    catch (e) { r.writeHead(404); r.end(); }
  });
  const origin = await new Promise((res) => srv.listen(0, '127.0.0.1', () => res('http://127.0.0.1:' + srv.address().port)));
  const br = await chromium.launch({ executablePath: '/usr/bin/google-chrome', headless: true, args: ['--no-sandbox', '--disable-gpu'] });
  const seed = (names) => { if (location.hostname !== '127.0.0.1') return; localStorage.setItem('vp-tour.v1', '1');
    const h = {}; names.forEach((n, i) => { h['file:' + n + '|' + (100 + i) + '|179823129210' + i] = { p: 1, t: 1798231353 + i, d: 60, n: n, pf: 'aa' + i }; });
    localStorage.setItem('vp-lphist.v1', JSON.stringify(h)); };
  const measured = [];
  try {
    for (const count of [3, 1]) {
      const ctx = await br.newContext({ viewport: { width: 1000, height: 900 }, serviceWorkers: 'block' });
      const names = ['alpha.mp4', 'beta.mp4', 'gamma.mp4'].slice(0, count);
      await ctx.addInitScript(seed, names);
      const p = await ctx.newPage();
      p.setDefaultTimeout(30000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1000);
      const rowsBefore = await p.evaluate(() => document.querySelectorAll('#lpRecs505 .pl-item').length);
      await p.locator('#lpRecs505 .pl-del').first().focus();
      const hadFocus = await p.evaluate(() => document.activeElement.className);
      await p.keyboard.press('Enter');
      await p.waitForTimeout(800);
      const after = await p.evaluate(() => {
        const a = document.activeElement, msg = document.getElementById('lpRecsMsg505');
        return { rows: document.querySelectorAll('#lpRecs505 .pl-item').length,
          activeTag: a ? a.tagName : null, activeId: a ? a.id : null, activeClass: a ? a.className : null,
          activeLabel: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 60) : null,
          inShelf: !!(a && a.closest && a.closest('#lpRecs505')),
          msg: msg ? msg.textContent : null, msgRole: msg ? msg.getAttribute('role') : null };
      });
      console.log('seed ' + count + ': rows ' + rowsBefore + ' -> ' + after.rows + ', focus ' + hadFocus + ' -> ' + after.activeTag + '#' + after.activeId + '.' + after.activeClass + ' (' + after.activeLabel + '), message ' + JSON.stringify(after.msg) + ' role=' + after.msgRole);
      assert.equal(rowsBefore, count, 'the shelf did not show ' + count + ' row(s)');
      assert.equal(after.rows, count - 1, 'hiding one row did not remove exactly one');
      assert.ok(after.msg && after.msg.trim().length > 0, 'hiding a row says nothing');
      assert.notEqual(after.activeTag, 'BODY', 'the keyboard fell to the page body after hiding a row (' + count + ' row(s) seeded)');
      assert.ok(after.inShelf, 'the keyboard did not stay in the shelf (' + after.activeTag + '#' + after.activeId + ')');
      measured.push({ seeded: count, rows: after.rows, focus: after.activeTag + '.' + after.activeClass, msg: after.msg });
      await p.screenshot({ path: '/downloads/w17-hide-guard-' + count + '.png' });
      await ctx.close();
    }
    // mutation self-check, judged after the flags above: a page that never had a focused Hide button must report <body>, so
    // the assertion above is measuring the removal and not something the page does on every load.
    const ctx = await br.newContext({ viewport: { width: 1000, height: 900 } });
    await ctx.addInitScript(seed, ['solo.mp4']);
    const p = await ctx.newPage();
    await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p.waitForTimeout(800);
    const untouched = await p.evaluate(() => { const a = document.activeElement; return { tag: a ? a.tagName : null, inShelf: !!(a && a.closest && a.closest('#lpRecs505')) }; });
    assert.equal(untouched.inShelf, false, 'the mutation check failed: focus is already in the shelf before any click (' + JSON.stringify(untouched) + ')');
    console.log('mutation check: with nothing clicked, focus is on ' + untouched.tag + ', not in the shelf');
    await ctx.close();
    console.log('PASS hiding a shelf row keeps the keyboard in the shelf: ' + JSON.stringify(measured));
  } finally { await br.close(); srv.close(); }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });

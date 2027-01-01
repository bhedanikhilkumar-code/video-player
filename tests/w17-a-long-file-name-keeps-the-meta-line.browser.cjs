// GUARD-BUDGET: 60 s - one page load with a seeded shelf, two viewports; measured 22 s on this box 2026-12-26
// Round w17: a long file name ellipsizes in its own row instead of pushing the meta line onto a second row.
//
// Measured today: .pl-top is a wrapping flex row, .pl-name is flex:0 1 auto with max-width:100%, so a 130-character
// name with no spaces takes the whole line and "Opened once · 0:02" wraps below it - the row doubles in height
// (51 px against 23 px for a short name) on a desktop and on a phone. The fix lets the name shrink: the row keeps one
// line, the name ellipsizes, and the meta stays where it belongs.
const assert = require('node:assert/strict');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const LONG = 'a-very-long-file-name-with-no-spaces-at-all-' + 'x'.repeat(90) + '.mp4';
const NAMES = [LONG, 'مقدمة-Introduction-2024-01-final.mp4', 'प्रस्तावना-पहला-भाग.mp4', 'સામાન્ય-વિડિયો.mp4', 'short.mp4'];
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
    for (const vw of [1200, 380]) {
      const ctx = await br.newContext({ viewport: { width: vw, height: 900 }, serviceWorkers: 'block' });
      await ctx.addInitScript((names) => {
        if (location.hostname !== '127.0.0.1') return;
        localStorage.setItem('vp-tour.v1', '1');
        const h = {};
        names.forEach((n, i) => { h['file:' + n + '|' + (10000 + i * 111) + '|17982312921' + (60 + i)] = { p: 1, t: 1798231353 + i * 60, d: 120 + i * 30, n: n, pf: '7b4f21' + i }; });
        localStorage.setItem('vp-lphist.v1', JSON.stringify(h));
      }, NAMES);
      const p = await ctx.newPage();
      p.setDefaultTimeout(30000);
      await p.goto(origin + '/', { waitUntil: 'domcontentloaded' });
      await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
      await p.waitForTimeout(1200);
      const out = await p.evaluate((longName) => {
        const ul = document.querySelector('#lpRecs505 ul');
        if (!ul) return { rows: 0 };
        const rows = [...ul.children].map((li) => {
          const nm = li.querySelector('.pl-name'), sub = li.querySelector('.rec-sub'), top = li.querySelector('.pl-top');
          const cs = getComputedStyle(nm);
          const r = nm.getBoundingClientRect(), s = sub.getBoundingClientRect(), t = top.getBoundingClientRect();
          return { name: nm.textContent, isLong: nm.textContent === longName,
            nameTop: Math.round(r.top), subTop: Math.round(s.top), topH: Math.round(t.height),
            nameW: Math.round(r.width), nameSW: nm.scrollWidth, subLeft: Math.round(s.left),
            overflow: cs.overflow, textOverflow: cs.textOverflow, ws: cs.whiteSpace };
        });
        return { rows: rows.length, list: rows, docOverflow: document.documentElement.scrollWidth > document.documentElement.clientWidth };
      }, LONG);
      const shortRow = (out.list || []).find(r => !r.isLong);
      const longRow = (out.list || []).find(r => r.isLong);
      console.log('viewport ' + vw + ': rows ' + out.rows + ', docOverflow ' + out.docOverflow);
      for (const r of out.list || []) console.log('  ' + JSON.stringify(r));
      assert.ok(longRow, 'the long name has no row in the shelf at ' + vw);
      assert.ok(shortRow, 'the short name has no row in the shelf at ' + vw);
      assert.equal(out.docOverflow, false, 'the page scrolls sideways at ' + vw);
      assert.equal(longRow.topH, shortRow.topH, 'the long name makes its row taller (' + longRow.topH + ' px against ' + shortRow.topH + ' px) at ' + vw);
      const gapLong = longRow.subTop - longRow.nameTop, gapShort = shortRow.subTop - shortRow.nameTop;
      assert.ok(Math.abs(gapLong - gapShort) <= 1, 'the meta line is not on the name line at ' + vw + ' (gap ' + gapLong + ' px on the long row against ' + gapShort + ' px on the short row)');
      assert.ok(longRow.nameSW > longRow.nameW + 4, 'the long name is not ellipsized at ' + vw + ' (scrollWidth ' + longRow.nameSW + ', width ' + longRow.nameW + ')');
      assert.equal(longRow.textOverflow, 'ellipsis', 'the name has no ellipsis at ' + vw);
      assert.ok(longRow.subLeft > longRow.nameW, 'the meta starts before the name ends at ' + vw);
      measured.push({ vw: vw, topH: longRow.topH, gap: gapLong, nameW: longRow.nameW, nameSW: longRow.nameSW });
      await p.screenshot({ path: '/downloads/w17-shelf-guard-' + vw + '.png' });
      await ctx.close();
    }
    // mutation self-check, judged after the flags above: a short name must NOT be ellipsized, or the ellipsis assertion
    // above would pass on a name that simply fits and the guard would be measuring nothing.
    const ctx = await br.newContext({ viewport: { width: 1200, height: 900 } });
    await ctx.addInitScript(() => { if (location.hostname === '127.0.0.1') { localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-lphist.v1', JSON.stringify({ 'file:short.mp4|1|1': { p: 1, t: 1, d: 60, n: 'short.mp4', pf: 'aa' } })); } });
    const p2 = await ctx.newPage();
    await p2.goto(origin + '/', { waitUntil: 'domcontentloaded' });
    await p2.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
    await p2.waitForTimeout(1000);
    const short = await p2.evaluate(() => { const nm = document.querySelector('#lpRecs505 .pl-name'); return nm ? { w: Math.round(nm.getBoundingClientRect().width), sw: nm.scrollWidth } : null; });
    assert.ok(short && short.sw <= short.w + 4, 'the mutation check failed: a short name reports an ellipsis (' + JSON.stringify(short) + ')');
    console.log('mutation check: a short name is not ellipsized (' + JSON.stringify(short) + ')');
    await ctx.close();
    console.log('PASS a long file name ellipsizes and the meta line stays on its row: ' + JSON.stringify(measured));
  } finally {
    await br.close(); srv.close();
  }
})().catch((e) => { console.error(e && e.message || e); process.exit(1); });

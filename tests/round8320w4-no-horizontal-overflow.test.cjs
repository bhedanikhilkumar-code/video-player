// Round 8320 (worker 4): at a 160px viewport the document was 230px wide against a 160px client - 70px of content
// beyond the right edge, reachable only by scrolling sideways.
//
// Found by hiding body children one at a time until the document width dropped, then descending the same way. The
// culprit was the .nav-caption row in #wrap: a flex row of three labels ("YOUR WORKSPACE", "Collapse all", "Swipe to
// explore") that is 214px of content in a 128px box and does not wrap. Its big-text variant already wraps, so this is
// the same rule reaching the case it was written for.
//
// Row 1: document scrollWidth equals clientWidth at 160px and at 320px - no horizontal scroll of the page.
// Row 2: every header control is at least 44x44 with its label inside its own box. Controls that sit beyond the right
// edge are only acceptable if they are inside a row that scrolls horizontally (overflow-x auto), which is the ruled
// pattern for the head-actions row, the feature band and the dock - those are reachable by swiping that row.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  for (const W of [160, 320]) {
    await p.setViewportSize({ width: W, height: 800 });
    await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
    await p.goto('http://localhost:8538/?cb=r8320-' + W, { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1200);

    const r = await p.evaluate(() => {
      const de = document.documentElement;
      const inScroller = (e) => { let n = e.parentElement; while (n && n !== document.documentElement) { if (/(auto|scroll)/.test(getComputedStyle(n).overflowX)) return n.id || String(n.className).slice(0, 16); n = n.parentElement; } return null; };
      const head = document.querySelector('.site-head');
      const ctrls = Array.from(head.querySelectorAll('button, a[href], select, input, [role="button"]')).filter((e) => e.getClientRects().length);
      const rows = ctrls.map((e) => {
        const b = e.getBoundingClientRect();
        const rg = document.createRange(); rg.selectNodeContents(e);
        const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
        return { id: e.id || String(e.className).slice(0, 14) || e.tagName, l: Math.round(b.left), r: Math.round(b.right),
          w: Math.round(b.width), h: Math.round(b.height),
          paintOver: lines.reduce((m, x) => Math.max(m, Math.round(x.right - b.right)), 0),
          scroller: inScroller(e) };
      });
      return { scrollW: de.scrollWidth, clientW: de.clientWidth, rows };
    });

    assert.strictEqual(r.scrollW, r.clientW, 'the page scrolls sideways at a ' + W + 'px viewport: document ' + r.scrollW + 'px against a ' + r.clientW + 'px client');
    assert.ok(r.rows.length >= 4, 'expected the header controls at ' + W + 'px, saw ' + r.rows.length);
    for (const c of r.rows) {
      assert.ok(c.w >= 44 && c.h >= 44, 'header control under 44px at ' + W + 'px: #' + c.id + ' ' + c.w + 'x' + c.h);
      assert.ok(c.paintOver <= 1, 'header control clipped its label at ' + W + 'px: #' + c.id + ' ' + c.paintOver + 'px past its box');
      const off = c.l < -1 || c.r > r.clientW + 1;
      assert.ok(!off || c.scroller, 'header control is off screen at ' + W + 'px and not inside a scrolling row: #' + c.id + ' ' + c.l + '..' + c.r);
    }
    console.log('  at ' + W + 'px: document ' + r.scrollW + ' = client ' + r.clientW + ', ' + r.rows.length + ' header controls, ' + r.rows.filter((c) => c.scroller).length + ' in a scrolling row');
  }
  console.log('PASS round8320: no horizontal page scroll at 160px or 320px, header controls at least 44px with their labels whole');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

// Round 8984: every placeholder that was far from its rendered height, in one round.
//
// The card fix in 8968 was one rule of five. Swept at 390 and 1280 wide, reading the declared placeholder from computed
// style and the rendered height from the same element: `.lib-list>li` said 160 and measured 73 (2.19x) and 94 (1.70x);
// `#help` said 480 and measured 90 (5.33x); `#about` said 480 and measured 150 (3.2x); `#lp` and `#library` said 480 and
// measured 12,785 / 5,774 and 16,825 / 17,343 (0.04x and 0.03x). `#dl` was close enough at 492 and 405 and is left
// alone.
//
// Two sections cannot be given a constant: their rendered height varies by thousands of pixels, so a fixed placeholder
// would be wrong in one direction or the other, and skipping a section that large buys nothing but a jump. Those two
// are not skipped at all, and this guard says so rather than pinning a number that would be a guess.
const assert = require('assert');
const harness = require('./round538-harness.cjs');

const LIMIT = 1.5;

(async () => {
  await harness(async ({ p }) => {
    for (const vp of [{ width: 390, height: 844 }, { width: 1280, height: 900 }]) {
      await p.setViewportSize(vp);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.waitForTimeout(1500);
      await p.evaluate(() => window.vpExpandSection && window.vpExpandSection('library'));
      await p.waitForTimeout(300);

      const rows = await p.evaluate(() => {
        const read = (sel) => {
          const el = document.querySelector(sel);
          if (!el) return { sel, missing: true };
          const cs = getComputedStyle(el);
          const m = /([\d.]+)px/.exec(cs.containIntrinsicSize || '');
          el.scrollIntoView({ block: 'center' });
          return {
            sel,
            visibility: cs.contentVisibility,
            placeholder: m ? Number(m[1]) : null,
            real: Math.round(el.getBoundingClientRect().height),
          };
        };
        return ['details.r239-card', '.lib-list>li', '#dl', '#help', '#about', '#lp', '#library'].map(read);
      });

      for (const r of rows) {
        assert.ok(!r.missing, 'the element should be on the page: ' + r.sel);
        if (r.visibility === 'visible') {
          assert.strictEqual(r.placeholder, null,
            r.sel + ' is not skipped, so it should declare no placeholder: ' + JSON.stringify(r));
          continue;
        }
        assert.ok(r.real > 0, r.sel + ' should have a rendered height: ' + JSON.stringify(r));
        const ratio = r.placeholder / r.real;
        assert.ok(ratio <= LIMIT && ratio >= 1 / LIMIT,
          'at ' + vp.width + ' wide ' + r.sel + ' declares ' + r.placeholder + ' px and renders ' + r.real
          + ' px (' + ratio.toFixed(2) + 'x): every one that comes into view moves the page by '
          + Math.abs(r.placeholder - r.real) + ' px');
      }

      // the two sections that cannot hold a constant are deliberately not skipped
      const big = rows.filter((r) => r.sel === '#lp' || r.sel === '#library');
      for (const r of big) {
        assert.strictEqual(r.visibility, 'visible',
          r.sel + ' renders at thousands of pixels and is not given a constant placeholder, so it must not be skipped: '
          + JSON.stringify(r));
      }
    }

    console.log('round 8984: every skipped element declares a placeholder within 1.5x of what it renders at 390 and 1280, '
      + 'and the two sections too large for a constant are not skipped at all');
  });
})().catch((e) => { console.log('FAIL ' + (e && e.message)); process.exit(1); });

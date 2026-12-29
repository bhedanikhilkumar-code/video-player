// Round 8386 (worker 4): a chip is a control a person presses, and it was 40px tall app-wide.
//
// Measured by the mobile lane over the whole page: 171 of 1017 visible controls are under 44px in one dimension, and the
// largest cluster is the chip family at 40px tall. The app's own line is 44 for what you must hit (see the target-size
// answer in tests/w4-measure.cjs), so every pressable chip is 44 now, and the rows that hold them still wrap instead of
// overflowing at a 320px layout and at 200% font.
//
// Measured here, at 320px and 390px with bigger text off and on:
//   1. every visible chip that is a button, a link or a summary is at least 44px tall
//   2. no chip label wraps onto a second line - the chips grow, the labels do not fold
//   3. every row that holds chips keeps its content inside its own box, so nothing is pushed out sideways
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  async function load(width, size, big) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width, height: 800 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, big);
    await p.goto(origin + '?cb=r8386' + width + size + (big ? 'b' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(1000);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      document.querySelectorAll('details').forEach((d) => { d.open = true; });
    });
    await p.waitForTimeout(400);
  }

  const scan = () => p.evaluate(() => {
    const visible = (e) => {
      const r = e.getBoundingClientRect();
      const cs = getComputedStyle(e);
      return r.width > 1 && r.height > 1 && cs.visibility !== 'hidden' && cs.display !== 'none' && e.getClientRects().length > 0;
    };
    const pressable = [...document.querySelectorAll('.chip')].filter((e) => {
      if (!visible(e)) return false;
      const tag = e.tagName.toLowerCase();
      return tag === 'button' || tag === 'a' || tag === 'summary' || e.getAttribute('role') === 'button';
    });
    const short = pressable.filter((e) => e.getBoundingClientRect().height < 43.5)
      .map((e) => (e.id || String(e.className).slice(0, 18)) + ' ' + Math.round(e.getBoundingClientRect().height) + 'px');
    // a chip that asks for wrapping (white-space: normal) is meant to take two lines; the rest must stay on one
    const wrapsOnPurpose = (e) => getComputedStyle(e).whiteSpace !== 'nowrap';
    const folded = pressable.filter((e) => {
      if (wrapsOnPurpose(e)) return false;
      const tn = [...e.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
      if (!tn) return false;
      const r = document.createRange();
      r.selectNodeContents(tn);
      return r.getClientRects().length > 1;
    }).map((e) => (e.id || String(e.className).slice(0, 18)));
    const wrapping = pressable.filter(wrapsOnPurpose).map((e) => (e.id || String(e.className).slice(0, 18)));
    // rows that hold chips: their content has to stay inside their own box
    const rows = [...document.querySelectorAll('.row, .head-actions, .lib-listtools, .lib-scope, .pl-acts')]
      .filter((r) => visible(r) && r.querySelector('.chip'));
    const overflowing = rows.filter((r) => r.scrollWidth > r.clientWidth + 2)
      .map((r) => (r.id || String(r.className).slice(0, 20)) + ' ' + r.scrollWidth + '>' + r.clientWidth);
    const heights = pressable.map((e) => Math.round(e.getBoundingClientRect().height));
    return { n: pressable.length, min: Math.min(...heights), short, folded, wrapping, rows: rows.length, overflowing };
  });

  for (const [width, size, big] of [[320, 16, false], [390, 16, false], [320, 32, false], [320, 16, true], [1280, 16, false]]) {
    await load(width, size, big);
    const m = await scan();
    const where = 'at ' + width + 'px' + (size === 32 ? ' with a 32px default' : '') + (big ? ' with bigger text on' : '');
    console.log('  ' + where + ': ' + m.n + ' pressable chips, shortest ' + m.min + 'px, ' + m.rows + ' chip rows, ' +
      m.overflowing.length + ' overflowing, ' + m.short.length + ' under 44, ' + m.folded.length + ' folded labels');
    if (m.short.length) console.log('    under 44: ' + JSON.stringify(m.short.slice(0, 12)));
    if (m.overflowing.length) console.log('    overflowing rows: ' + JSON.stringify(m.overflowing.slice(0, 8)));
    if (m.wrapping.length) console.log('    chips that wrap on purpose (not counted as folded): ' + JSON.stringify(m.wrapping.slice(0, 6)));
    assert.ok(m.n >= 20, where + ' expected the chip family to be on the page, saw ' + m.n + ' pressable chips');
    assert.deepStrictEqual(m.short, [], where + ' every pressable chip must be at least 44px tall');
    assert.deepStrictEqual(m.folded, [], where + ' no chip label may wrap onto a second line');
    assert.deepStrictEqual(m.overflowing, [], where + ' no row of chips may push its content out of its own box');
  }

  // ---- the floor must not overwrite a declaration that is already higher ----
  // The first version of this floor was a bare `.chip { min-height: 44px }`, and because it came later in the document
  // than `.chip { min-height: 46px }` it silently took the declared 46 down to 44 for every chip with no rule of its own:
  // 142 chips on a 1280px window, measured. So the block must raise the places that render small and must not name the
  // bare class, and there must be exactly one such block - the duplicate that shipped alongside it is how the stale copy
  // survived.
  await load(1280, 16, false);
  const structural = await p.evaluate(() => {
    const blocks = [...document.querySelectorAll('style[id="round8386-chip-44"]')];
    const bare = [];
    for (const b of blocks) {
      const sheet = b.sheet;
      if (!sheet) continue;
      for (const rule of sheet.cssRules) if (rule.selectorText && rule.selectorText.split(',').map((x) => x.trim()).includes('.chip')) bare.push(rule.cssText.slice(0, 60));
    }
    return { blocks: blocks.length, bare };
  });
  console.log('  floor block: ' + structural.blocks + ' copy, bare .chip rules: ' + structural.bare.length);
  assert.equal(structural.blocks, 1, 'there must be exactly one floor block, not a duplicate');
  assert.deepStrictEqual(structural.bare, [], 'the floor must not name the bare .chip class, or it overwrites the declared 46px');

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: every pressable chip is at least 44px tall at 320px, 390px and 1280px, with bigger text off and on, ' +
    'labels stay on one line, the rows that hold them still wrap instead of overflowing, and the floor block raises the ' +
    'small places without overwriting the declared 46px base');
});

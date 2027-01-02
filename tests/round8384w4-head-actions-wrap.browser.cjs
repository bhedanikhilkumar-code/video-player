// Round 8384 (worker 4): at a narrow layout the header controls are a sideways rail.
//
// Below about 520px the header actions row (.head-actions: search, simple mode, car mode, language, theme) is wider than
// the row it sits in, and the row was left as overflow-x: auto with a fade at the right edge. A fade is a hint, not a
// control: the language and theme chips are the two a person looks for first, and at a 320px layout both sit past the
// right edge with nothing to click. The row wraps now, at every width where it used to scroll.
//
// Three properties, at 320px and at 390px, with bigger text off and on:
//   1. the row does not scroll sideways - nothing in the header needs a swipe to reach
//   2. every chip is inside the viewport, and every chip's label stays on one line (the reason the row was made a rail in
//      round 451 was that wrapping squeezed the labels into three-line pills; wrapping whole chips does not)
//   3. the header stays a sensible share of the screen - it may not eat more than 40% of the viewport height
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  async function load(width, big) {
    await p.setViewportSize({ width, height: width <= 320 ? 800 : 844 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, big);
    await p.goto(origin + '?cb=h384' + width + (big ? 'b' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
  }

  const read = () => p.evaluate(() => {
    const row = document.querySelector('.head-actions');
    const head = document.querySelector('.site-head');
    const vw = window.innerWidth;
    const chips = [...row.querySelectorAll('.chip')].filter((c) => c.getBoundingClientRect().width > 1);
    return {
      row: { sw: row.scrollWidth, cw: row.clientWidth, ox: getComputedStyle(row).overflowX },
      headH: Math.round(head.getBoundingClientRect().height),
      vh: window.innerHeight,
      past: chips.filter((c) => c.getBoundingClientRect().right > vw + 1)
        .map((c) => (c.id || (c.textContent || '').trim().slice(0, 14))),
      multiLine: chips.filter((c) => {
        const tn = [...c.childNodes].find((n) => n.nodeType === 3 && n.nodeValue.trim());
        if (!tn) return false;
        const r = document.createRange();
        r.selectNodeContents(tn);
        return r.getClientRects().length > 1;
      }).map((c) => (c.id || (c.textContent || '').trim().slice(0, 14))),
      chips: chips.map((c) => ({ id: c.id, right: Math.round(c.getBoundingClientRect().right), h: Math.round(c.getBoundingClientRect().height) })),
    };
  });

  for (const [width, big] of [[320, false], [320, true], [390, false]]) {
    await load(width, big);
    const m = await read();
    const where = 'at ' + width + 'px' + (big ? ' with bigger text on' : '');
    console.log('  ' + where + ': row ' + m.row.sw + ' content in ' + m.row.cw + ' box (overflow-x ' + m.row.ox + '), header ' +
      m.headH + 'px of ' + m.vh + 'px viewport (' + Math.round((m.headH / m.vh) * 100) + '%), chips ' + JSON.stringify(m.chips));
    assert.ok(m.row.sw <= m.row.cw + 2,
      where + ' the header actions row must not scroll sideways (' + m.row.sw + ' content in a ' + m.row.cw + ' box)');
    assert.deepStrictEqual(m.past, [], where + ' every header chip must be inside the viewport, not past its right edge');
    assert.deepStrictEqual(m.multiLine, [], where + ' no chip label may wrap onto a second line - whole chips wrap, labels do not');
    assert.ok(m.headH <= m.vh * 0.4,
      where + ' the header must stay under 40% of the viewport height (' + m.headH + 'px of ' + m.vh + 'px)');
  }

  console.log('PASS: at 320px and 390px the header controls wrap instead of scrolling sideways - every chip is inside the ' +
    'viewport, every label stays on one line, and the header stays under 40% of the screen');
});

// Round 8388 (worker 4): the activity calendar's day grid was not seven columns wide at narrow widths.
//
// The grid was sized by "as many 44px columns as fit". At a 320px layout that is five columns - and the weekday header
// row (M T W T F S S) is the first row of the same grid, so the last two labels spilled onto the next row beside the 1st
// of the month, and every week broke after Friday. At 360 and 390 it drew seven tracks but each day cell kept its own
// content width (35px for one digit, 44px for two), so cells overflowed their tracks and the grid's box came out 5-9px
// wider than the card: ragged columns instead of a calendar.
//
// Measured at 320, 360 and 390px, bigger text off and on:
//   1. the grid has exactly seven tracks
//   2. the first row of the grid holds all seven weekday labels - they do not spill onto a second row
//   3. no cell is wider than its own grid, and the grid's content fits its box (scrollWidth equals clientWidth)
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p, origin }) => {
  const cdp = await p.context().newCDPSession(p);

  async function load(width, size, big) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: Math.round(size * 0.8125) } });
    await p.setViewportSize({ width, height: 844 });
    await p.evaluate((b) => {
      localStorage.clear();
      localStorage.setItem('vp-tour.v1', '1');
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, theme: 'light', bigText: b }));
    }, big);
    await p.goto(origin + '?cb=r8388' + width + size + (big ? 'b' : 'n'), { waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    await p.waitForTimeout(900);
    await p.evaluate(() => {
      document.documentElement.classList.add('low-fx');
      document.documentElement.style.scrollBehavior = 'auto';
      const cal = document.getElementById('actCalCard');
      if (cal && !cal.open) { cal.open = true; cal.dispatchEvent(new Event('toggle')); }
    });
    await p.waitForTimeout(600);
  }

  const scan = () => p.evaluate(() => {
    const g = document.getElementById('acGrid');
    const cs = getComputedStyle(g);
    const tracks = cs.gridTemplateColumns.split(' ').filter((x) => x && x !== '0px');
    const cells = [...g.children];
    const firstTop = Math.round(cells[0].getBoundingClientRect().top);
    const firstRow = cells.filter((c) => Math.round(c.getBoundingClientRect().top) === firstTop)
      .map((c) => (c.textContent || '').trim());
    const gridRect = g.getBoundingClientRect();
    const past = cells.filter((c) => c.getBoundingClientRect().right > gridRect.right + 1)
      .map((c) => (c.textContent || '').trim() + ' ' + Math.round(c.getBoundingClientRect().right));
    return { tracks: tracks.length, trackSizes: tracks.map((t) => Math.round(parseFloat(t))).slice(0, 8),
      firstRow, scrollW: g.scrollWidth, clientW: g.clientWidth, past,
      cellW: cells.slice(0, 8).map((c) => Math.round(c.getBoundingClientRect().width)) };
  });

  for (const [width, size, big] of [[320, 16, false], [360, 16, false], [390, 16, false], [320, 32, false], [390, 16, true]]) {
    await load(width, size, big);
    const m = await scan();
    const where = 'at ' + width + 'px' + (size === 32 ? ' with a 32px default' : '') + (big ? ' with bigger text on' : '');
    console.log('  ' + where + ': ' + m.tracks + ' tracks ' + JSON.stringify(m.trackSizes) + ', first row [' +
      m.firstRow.join(' ') + '], grid ' + m.scrollW + ' content in ' + m.clientW + ', cells ' + JSON.stringify(m.cellW));
    assert.equal(m.tracks, 7, where + ' the calendar must have seven columns, saw ' + m.tracks);
    assert.equal(m.firstRow.length, 7, where + ' the first row must hold all seven weekday labels, saw ' + m.firstRow.length +
      ' (' + m.firstRow.join(' ') + ')');
    assert.deepStrictEqual(m.past, [], where + ' no day cell may sit outside its own grid');
    assert.ok(m.scrollW <= m.clientW + 1, where + ' the grid must fit its own box (' + m.scrollW + ' content in ' + m.clientW + ')');
  }

  await cdp.send('Page.setFontSizes', { fontSizes: { standard: 16, fixed: 13 } }).catch(() => {});
  console.log('PASS: the activity calendar is seven columns at 320, 360 and 390px with bigger text off and on, the weekday ' +
    'row holds all seven labels, and every day cell sits inside its own grid');
});

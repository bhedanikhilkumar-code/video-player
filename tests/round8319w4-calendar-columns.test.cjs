// Round 8319 (worker 4): the activity calendar kept seven day columns at every card width.
//
// The grid is repeat(7, minmax(0,1fr)) and the day cells carry a 44px minimum, so at a 160px viewport the card is
// 74px, each column was about 6px, and the cells ran 3-36px past the card. Ruled shape: fewer columns per row, never
// a smaller cell - a day you cannot tap is worse than a calendar that wraps.
//
// Row 1: every day cell is at least 44px wide and none leaves the card.
// Row 2: fewer than seven cells share a row at this width, which is the "fewer columns" half.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8319', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const r = await p.evaluate(() => {
    const grid = document.getElementById('acGrid');
    if (!grid) return { missing: true };
    const card = grid.closest('[id]');
    const cs = getComputedStyle(card);
    const contentRight = card.getBoundingClientRect().right - parseFloat(cs.paddingRight);
    const cells = Array.from(grid.querySelectorAll('.ac-d')).filter((c) => c.getClientRects().length);
    const rows = {};
    for (const c of cells) { const t = Math.round(c.getBoundingClientRect().top); rows[t] = (rows[t] || 0) + 1; }
    return {
      cardId: card.id, cardW: Math.round(card.getBoundingClientRect().width), n: cells.length,
      minW: Math.min(...cells.map((c) => Math.round(c.getBoundingClientRect().width))),
      maxOver: Math.max(...cells.map((c) => Math.round(c.getBoundingClientRect().right - contentRight))),
      firstRowCount: rows[Math.min(...Object.keys(rows).map(Number))],
    };
  });
  assert.ok(!r.missing, 'the activity calendar is not on the page');

  assert.ok(r.minW >= 44, 'a day cell is smaller than 44px at a 160px viewport: narrowest is ' + r.minW + 'px');
  assert.ok(r.maxOver <= 1, 'a day cell leaves the card at a 160px viewport: ' + r.maxOver + 'px past the content box');
  assert.ok(r.firstRowCount < 7, 'the calendar still fits seven columns into a ' + r.cardW + 'px card: ' + r.firstRowCount + ' cells in the first row');

  // Row 3: a wide card keeps seven columns, so the fix narrows nothing that had room.
  await p.setViewportSize({ width: 900, height: 900 });
  await p.waitForTimeout(600);
  const wide = await p.evaluate(() => {
    const grid = document.getElementById('acGrid');
    const cells = Array.from(grid.querySelectorAll('.ac-d')).filter((c) => c.getClientRects().length);
    const rows = {};
    for (const c of cells) { const t = Math.round(c.getBoundingClientRect().top); rows[t] = (rows[t] || 0) + 1; }
    return { cardW: Math.round(grid.closest('[id]').getBoundingClientRect().width), firstRowCount: rows[Math.min(...Object.keys(rows).map(Number))] };
  });
  // The base layout puts six or seven cells in the first row of a wide card (it depends on how the month starts);
  // what must not happen is the narrow rule leaking and collapsing it to one or two.
  assert.ok(wide.firstRowCount >= 6, 'a wide card no longer shows a full week row: ' + wide.firstRowCount + ' in the first row of a ' + wide.cardW + 'px card');

  console.log('PASS round8319: ' + r.n + ' day cells, narrowest ' + r.minW + 'px, none outside the ' + r.cardW + 'px card, ' + r.firstRowCount + ' per row at a 160px viewport, ' + wide.firstRowCount + ' per row at 900px');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

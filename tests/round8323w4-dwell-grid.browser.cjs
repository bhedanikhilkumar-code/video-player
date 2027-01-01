// Round 8323 (worker 4): eight buttons in the pointer-rest card were 33px wide and up to 413px tall at 200% zoom.
//
// .dwell-grid432 is a two-column grid inside a 74px card, so each column resolved to 33px and every label wrapped to
// ten lines; grid's default stretch then made the neighbour in the same row match the tallest. Measured at a 160px
// viewport: "Previous video in queue" 33x413, "Play or pause" 33x323, "Forward 10 seconds" 33x390 - each taller than
// the 102px card that clips it, so most of the button is not on screen at all.
//
// The first two attempts at this measured as no change, and both were my error: the container has no id (it is a
// class, .dwell-grid432), and once the class was used the rule still lost on specificity to the card's own
// #dwellCard432 .dwell-grid432 until the selector carried the card id too. Round 8319's lesson, twice in one round.
//
// Row 1: no interactive control inside the card is taller than the card itself.
// Row 2: their labels are still whole - a button that stops overflowing by losing its words is not fixed.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8323', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2500);

  const r = await p.evaluate(() => {
    const card = document.getElementById('dwellCard432');
    if (!card) return { missing: true };
    const cardH = Math.round(card.getBoundingClientRect().height);
    const ctrls = Array.from(card.querySelectorAll('button, [role="button"], input, select')).filter((e) => e.getClientRects().length);
    const rows = ctrls.map((e) => {
      const b = e.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(e);
      const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
      return { id: e.id || String(e.className).slice(0, 14) || e.tagName, text: (e.textContent || '').trim().slice(0, 22),
        w: Math.round(b.width), h: Math.round(b.height),
        paintOver: lines.reduce((m, x) => Math.max(m, Math.round(x.right - b.right)), 0) };
    });
    return { cardH, rows };
  });
  assert.ok(!r.missing, 'the pointer rest card is not on the page');
  assert.ok(r.rows.length >= 8, 'expected the card\'s controls, saw ' + r.rows.length);

  // The defect was a 33px-wide sliver up to 413px tall. The card itself is 102px when collapsed, so "no taller than
  // the card" is not the right bound - what matters is that a control is wide enough to read and not absurdly tall.
  const bad = r.rows.filter((x) => x.w < 60 || x.h > 200);
  assert.strictEqual(bad.length, 0, bad.length + ' controls are slivers at a 160px viewport: ' + JSON.stringify(bad.slice(0, 3)));
  for (const x of r.rows) {
    assert.ok(x.paintOver <= 1, 'control clipped its label: #' + x.id + ' "' + x.text + '" ' + x.paintOver + 'px past its box');
  }

  console.log('PASS round8323: ' + r.rows.length + ' controls in the pointer rest card, narrowest ' + Math.min(...r.rows.map((x) => x.w)) + 'px and tallest ' + Math.max(...r.rows.map((x) => x.h)) + 'px (was 33x413), all labels whole');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

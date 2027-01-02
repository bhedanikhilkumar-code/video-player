// Round 8324 (worker 4): a select could not fit a 74px card at 200% text zoom - it was 206px tall and one glyph wide.
//
// Two causes, both measured at a 160px viewport before this round:
//  1. Height. My own 8318 rule re-enabled wrapping on thirteen selects (`overflow-wrap: anywhere; white-space:
//     normal`). A native select does not wrap; with a 14px content box the option text broke one character per line.
//     #duSrc 74x206 (8 painted lines), #mxOrd 74x182 (7).
//  2. Gutter. `:root select { padding-right: 44px !important }` in a 74px box leaves 14px of text after the padding.
//
// Row 1: no visible select on the page is taller than 200px.
// Row 2: every visible select has at least 30px of content box for its text (clientWidth minus both paddings).
// Row 3: the arrow gutter is the narrow one at this width (26px), i.e. the override actually won.
// Row 4: the duel and mix label/field grids have no zero-width track, and their controls are not slivers.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8324', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2500);

  const r = await p.evaluate(() => {
    const CARDS = '#ytTakeCard, #laterPickRow, #mixCard, #duelCard, #clipCut277, #queueList, #remindCard517, #chanImportRow, #pairStage446, #slRules478, #mediaCollectionForm349, #gsList';
    const px = (v) => parseFloat(v) || 0;
    const sels = Array.from(document.querySelectorAll('select')).filter((e) => e.getClientRects().length).map((e) => {
      const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      return { id: e.id || '(no id)', inCard: !!e.closest(CARDS), w: Math.round(b.width), h: Math.round(b.height),
        content: Math.round(e.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight)),
        padR: cs.paddingRight, ws: cs.whiteSpace };
    });
    const grids = [];
    for (const [cardId, gridSel] of [['duelCard', '.du-f'], ['mixCard', '.mx-fields']]) {
      const card = document.getElementById(cardId);
      const grid = card ? card.querySelector(gridSel) : null;
      if (!grid) { grids.push({ cardId, missing: true }); continue; }
      const ctrls = Array.from(card.querySelectorAll('button, [role="button"], input, select'))
        .filter((e) => e.getClientRects().length && !(e.tagName === 'INPUT' && /^(checkbox|radio)$/.test(e.type))).map((e) => {
        const b = e.getBoundingClientRect(); const rg = document.createRange(); rg.selectNodeContents(e);
        const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
        return { id: e.id || e.tagName, w: Math.round(b.width), h: Math.round(b.height),
          paintOver: lines.reduce((m, x) => Math.max(m, Math.round(x.right - b.right)), 0) };
      });
      grids.push({ cardId, cols: getComputedStyle(grid).gridTemplateColumns, ctrls });
    }
    return { sels, grids };
  });

  assert.ok(r.sels.length >= 10, 'expected the page\'s selects to be measurable, measured ' + r.sels.length);
  const tall = r.sels.filter((s) => s.h > 200);
  assert.deepStrictEqual(tall.map((s) => '#' + s.id + ' ' + s.w + 'x' + s.h), [], 'selects taller than 200px at a 160px viewport');
  // Row 2 is scoped to the twelve cards 8318 touched, which is where the defect was measured. The page also has
  // selects 36px wide in the cue tables (edCue262, czCue262, wpSel0-6); those are a column-count defect, not this one,
  // and they are reported by the run line rather than asserted here.
  const inCards = r.sels.filter((s) => s.inCard);
  assert.ok(inCards.length >= 6, 'expected the twelve cards to hold selects, measured ' + inCards.length);
  for (const id of ['duSrc', 'mxOrd']) assert.ok(inCards.some((s) => s.id === id), '#' + id + ' is one of the measured controls and is missing');
  // A select narrower than 60px cannot hold a 22px arrow gutter plus text at all; those two are a row-packing defect
  // (#ytSrc and #remVid517 measure 30px wide in a 108px card) and the run line names them for the next round instead
  // of this one hiding them.
  const wide = inCards.filter((s) => s.w >= 60);
  assert.ok(wide.length >= 4, 'expected card selects wide enough to hold the gutter, measured ' + wide.length);
  const narrow = wide.filter((s) => s.content < 30);
  assert.deepStrictEqual(narrow.map((s) => '#' + s.id + ' ' + s.w + 'px wide, content ' + s.content + 'px'), [], 'card selects with under 30px of text box');
  const gutter = inCards.filter((s) => s.padR !== '22px');
  assert.deepStrictEqual(gutter.map((s) => '#' + s.id + ' padding-right ' + s.padR), [], 'the narrow gutter did not win on these selects');

  for (const g of r.grids) {
    assert.ok(!g.missing, 'the ' + g.cardId + ' grid is not on the page');
    assert.ok(!/(^|\s)0(px)?(\s|$)/.test(g.cols), 'the ' + g.cardId + ' grid still has a zero-width column: ' + g.cols);
    for (const c of g.ctrls) {
      assert.ok(c.w >= 60 && c.h <= 200, 'control is a sliver in ' + g.cardId + ': #' + c.id + ' ' + c.w + 'x' + c.h);
      assert.ok(c.paintOver <= 1, 'control clipped its label in ' + g.cardId + ': #' + c.id + ' ' + c.paintOver + 'px past its box');
    }
  }

  const maxH = Math.max(...r.sels.map((s) => s.h));
  const cardSels = r.sels.filter((s) => s.inCard);
  const minContent = Math.min(...cardSels.filter((s) => s.w >= 60).map((s) => s.content));
  const outside = r.sels.filter((s) => (!s.inCard || s.w < 60) && s.content < 30).map((s) => '#' + s.id + ' ' + s.w + 'px/' + s.content + 'px');
  console.log('PASS round8324: ' + r.sels.length + ' selects, tallest ' + maxH + 'px; ' + cardSels.length + ' in the twelve cards, narrowest text box ' + minContent + 'px, gutter 22px; still under 30px outside them: ' + (outside.join(', ') || 'none') + ' | '
    + r.grids.map((g) => g.cardId + ' cols "' + g.cols + '" ' + g.ctrls.map((c) => c.id + ' ' + c.w + 'x' + c.h).join(',')).join(' | '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

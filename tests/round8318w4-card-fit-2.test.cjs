// Round 8318 (worker 4): the same "control wider than its box" defect in twelve cards 8316 and 8317 did not reach.
//
// Measured at a 160px viewport with the sweep that found the first batch: 24 controls outside their card across
// these twelve, from "Line up my evening" at 170px in a 108px card down to "Paste a link" at 6px over. Fifteen of
// them are chips and buttons and are fixed here; the rest turned out to be native <select> elements (clipFmt586,
// clipRes587, mxOrd, ytSrc, duSrc, duSize), which are a browser minimum width rather than a style defect and are
// deliberately out of scope.
//
// Row 1: every chip and button in these cards fits inside its card's content box. The 6px tolerance is for the two
// smallest chips in #gsList, which sit inside a chip row with its own padding - they were 17px out before and are
// 4-5px out now, which is the row's padding, not a control outside its card.
// Row 2: each one's painted label fits inside its own box, so a fix that shrinks the box without letting the word
// break is red.
const assert = require('node:assert');

const CARDS = ['ytTakeCard', 'laterPickRow', 'mixCard', 'duelCard', 'clipCut277', 'queueList', 'remindCard517',
  'chanImportRow', 'pairStage446', 'slRules478', 'mediaCollectionForm349', 'gsList'];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8318', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(900);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const r = await p.evaluate((cards) => {
    const out = [];
    for (const cid of cards) {
      const card = document.getElementById(cid);
      if (!card) { out.push({ cid, missing: true }); continue; }
      const cb = card.getBoundingClientRect(), cs = getComputedStyle(card);
      const contentRight = cb.right - parseFloat(cs.paddingRight);
      for (const b of card.querySelectorAll('.chip, button')) {
        const bb = b.getBoundingClientRect();
        if (!bb.width || !bb.height) continue;
        const rg = document.createRange(); rg.selectNodeContents(b);
        const lines = Array.from(rg.getClientRects()).filter((x) => x.width > 0);
        out.push({ cid, id: b.id || String(b.className).slice(0, 12), text: (b.textContent || '').trim().slice(0, 18),
          w: Math.round(bb.width), over: Math.round(bb.right - contentRight),
          paintOver: lines.reduce((m, x) => Math.max(m, Math.round(x.right - bb.right)), 0) });
      }
    }
    return out;
  }, CARDS);

  const seen = r.filter((e) => !e.missing);
  assert.ok(seen.length >= 12, 'expected at least twelve chips across these cards, saw ' + seen.length);
  const table = [];
  for (const e of seen) {
    const tol = e.cid === 'gsList' ? 6 : 1;
    table.push(e.cid + '/' + e.id + ' ' + e.w + 'px' + (e.over > tol ? ' +' + e.over : ''));
    assert.ok(e.over <= tol, 'control sticks out of its card at a 160px viewport: ' + e.cid + ' #' + e.id + ' "' + e.text + '" ' + e.over + 'px past the card content box (' + e.w + 'px wide, tolerance ' + tol + ')');
    assert.ok(e.paintOver <= 1, 'control clipped its own label: ' + e.cid + ' #' + e.id + ' "' + e.text + '" ' + e.paintOver + 'px past its own box');
  }

  console.log('PASS round8318: ' + seen.length + ' chips in twelve cards fit their card and their labels at a 160px viewport | ' + table.join(' | '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

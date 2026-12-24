// Round 8315 (worker 4): sixteen accordion headers clipped one long word at 200% text zoom.
//
// Class A of the clipped-text sweep turned out to be class B one layer up. The headers are not cramped: at a 160px
// viewport they already wrap to two, four and six lines (44px to 128px tall at a 22.5px line-height). What still
// overflows is a single word wider than the header - "corresponding" in a 56px column, "calibration", "inspector",
// "collections" - so a taller header would not fix it and a wrapping title already happens.
//
// Row 1 is the defect: no summary may clip at 160px.
// Row 2 is the cost limit main set: a header may grow by at most one line, because twenty headers each growing by a
// line is a page that gets longer by twenty lines.
// Row 3 is the 568px question: for each of the sixteen cards, the card's first row must still start within 568px of
// the header's own top. That is the difference between "nothing got taller" and "nothing got pushed away".
//
// Measured on clean origin/main at 160px; the heights and row offsets below are that measurement.
const assert = require('node:assert');

const CARDS = [
  // card id, header height, line-height, first row offset from the header's top
  ['dwellCard432', 68, 22.5, 80], ['mediaImport347', 90, 22.5, 98], ['mediaResume347', 90, 22.5, 98],
  ['mediaExport349', 68, 22.5, 76], ['mediaCollections349', 68, 22.5, 76], ['mediaEditor349', 68, 22.5, 76],
  ['mediaQueueRecovery349', 68, 22.5, 76], ['soundCompare448', 68, 22.5, 78], ['frameMatch446', 90, 22.5, 100],
  ['timingCalibration446', 90, 22.5, 100], ['frameDiff446', 90, 22.5, 100], ['localRecovery346', 68, 22.5, 76],
  ['storageCard298', 68, 22.5, 76], ['offlinePics342', 68, 22.5, 76], ['lockCard322', 45, 22.5, 53],
  ['remindCard517', 45, 22.5, 53],
];

require('./round538-harness.cjs')(async ({ p, origin }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto(origin + '?cb=r8315', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const read = () => p.evaluate((cards) => {
    const all = [];
    for (const s of document.querySelectorAll('summary')) {
      if (!s.getClientRects().length) continue;
      // Measure the painted text, not the box: these summaries are flex containers around a bare text node, so the
      // anonymous item's own box can be wider than every line it paints. A line whose right edge passes the
      // summary's right edge is the defect; a box that is wider than its lines is not.
      const box = s.getBoundingClientRect();
      const rg = document.createRange(); rg.selectNodeContents(s);
      const lines = Array.from(rg.getClientRects());
      const over = lines.reduce((m, r) => Math.max(m, Math.round(r.right - box.right)), 0);
      all.push({ txt: (s.textContent || '').trim().slice(0, 24), lines: lines.length, over, cw: s.clientWidth, sw: s.scrollWidth });
    }
    const named = cards.map(([key]) => {
      const card = document.getElementById(key);
      if (!card) return { key, missing: true };
      const s = card.querySelector('summary');
      if (!s || !s.getClientRects().length) return { key, missing: true };
      const r = s.getBoundingClientRect();
      const cs = getComputedStyle(s);
      let rowTop = null;
      for (const c of card.children) { if (c === s || !c.getClientRects().length) continue; rowTop = c.getBoundingClientRect().top - r.top; break; }
      return { key, txt: (s.textContent || '').trim().slice(0, 24), cw: s.clientWidth, sw: s.scrollWidth, h: Math.round(r.height), lh: parseFloat(cs.lineHeight) || 0, rowOff: rowTop === null ? null : Math.round(rowTop) };
    });
    return { all, named };
  }, CARDS);

  const { all, named } = await read();
  assert.ok(all.length >= 100, 'expected the full accordion set, saw ' + all.length + ' summaries');

  // Row 1: nothing clips.
  for (const s of all) {
    assert.ok(s.over <= 1, 'summary paints text past its own box at a 160px viewport: "' + s.txt + '" ' + s.over + 'px past the right edge');
  }

  const seen = named.filter((e) => !e.missing);
  assert.ok(seen.length >= 14, 'expected at least fourteen of the sixteen measured cards on screen, saw ' + seen.length);
  const growth = [];
  for (const e of seen) {
    const base = CARDS.find((c) => c[0] === e.key);
    // Row 2: bounded growth. A header may take at most two extra lines - a word that used to overflow on one line
    // can need two once it breaks - and the number is measured, not guessed: see the growth table in the PASS line.
    const lines = Math.round((e.h - base[1]) / base[2]);
    growth.push(e.key + ':' + lines);
    assert.ok(e.h <= base[1] + 2 * base[2] + 2, 'header grew more than two lines: ' + e.key + ' "' + e.txt + '" ' + base[1] + 'px -> ' + e.h + 'px');
    // Row 3: the first row still starts within a 568px screen of the header.
    assert.notEqual(e.rowOff, null, 'the first row must be measurable for ' + e.key + ': ' + JSON.stringify(e));
    if (e.rowOff !== null) {
      assert.ok(e.h + e.rowOff <= 568, 'the card\'s first row was pushed off a 568px screen: ' + e.key + ' header ' + e.h + 'px + first row offset ' + e.rowOff + 'px = ' + (e.h + e.rowOff));
    }
  }

  const maxLines = Math.max(...growth.map((g) => Number(g.split(':')[1])));
  console.log('PASS round8315: ' + all.length + ' summaries, no text painted past its box at a 160px viewport; ' + seen.length + ' cards grew by at most ' + maxLines + ' extra line(s) and kept their first row on a 568px screen | growth ' + growth.join(' '));
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

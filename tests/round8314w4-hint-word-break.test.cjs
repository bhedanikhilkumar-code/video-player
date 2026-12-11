// Round 8314 (worker 4): fourteen hint sentences and field labels clipped a single long word at 200% text zoom.
//
// These are not the empty-state rows (8312) and not the action buttons (8313): every one of them already wraps its
// text, and what clips is one word wider than the box it sits in - "differences" in a 56px label, "adjustments" in a
// 56px status line, the "?url=LINK&from=" token in the link hint. The box is the right width; the word has nowhere
// to break.
//
// Row 1 is the defect: at a 160px viewport none of them may clip, and the box may not grow to accommodate the word -
// the word breaks instead. The widths below are the measured base widths, so a fix that widens the box fails here.
// Row 2 keeps the 320px look honest: the same elements must still not clip there.
const assert = require('node:assert');

// measured on clean origin/main at a 160px viewport
const TARGETS = [
  ['#tipsP2', 108], ['#remDateHint518', 52], ['#acStatus448', 56], ['#fdStatus446', 56], ['#tcStatus446', 56],
  ['#frameDiff446 .hint', 56], ['#frameDiff446 label', 56], ['#soundCompare448 .hint', 56], ['#soundCompare448 label', 56],
  ['#timingCalibration446 .hint', 56], ['#galCompare492 .hint', 48], ['#offlineShelf432 .hint', 74],
];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8314', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(800);
  await p.evaluate(() => { document.querySelectorAll('details').forEach((d) => { d.open = true; }); });
  await p.waitForTimeout(500);

  const read = () => p.evaluate((targets) => targets.map(([sel, base]) => {
    const el = document.querySelector(sel);
    if (!el || !el.getClientRects().length) return { sel, base, missing: true };
    return { sel, base, cw: el.clientWidth, sw: el.scrollWidth, text: (el.textContent || '').trim().slice(0, 30) };
  }), TARGETS);

  const narrow = await read();
  const seen = narrow.filter((e) => !e.missing);
  assert.ok(seen.length >= 9, 'expected at least nine of the twelve measured hints to be on screen, saw ' + seen.length);

  for (const e of seen) {
    assert.ok(e.sw <= e.cw + 2, 'hint clipped at a 160px viewport: ' + e.sel + ' "' + e.text + '" needs ' + e.sw + 'px in ' + e.cw + 'px');
    assert.ok(e.cw <= e.base + 2, 'the box grew to fit the word instead of the word breaking: ' + e.sel + ' was ' + e.base + 'px, now ' + e.cw + 'px');
  }

  await p.setViewportSize({ width: 320, height: 800 });
  await p.waitForTimeout(500);
  const wide = (await read()).filter((e) => !e.missing);
  for (const e of wide) {
    assert.ok(e.sw <= e.cw + 2, 'hint clipped at 320px: ' + e.sel + ' "' + e.text + '" needs ' + e.sw + 'px in ' + e.cw + 'px');
  }

  console.log('PASS round8314: ' + seen.length + ' hints and labels show their whole sentence at a 160px viewport with no box growth (' + seen.map((e) => e.sel.split(' ')[0] + ' ' + e.cw + 'px').join(', ') + ')');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

// Round 8312 (worker 4): the empty-state hint could not be read at 200% text zoom.
//
// .lib-empty is a flex row: a 22px icon, a 12px gap, then the sentence. On a 320px phone the side card is 108px
// wide, so at 200% text zoom (160px viewport) the sentence was squeezed into 22px and clipped. Four cards ship
// this way: favourites, saved-for-later, the music queue, and the "nothing to continue" hint. Each one was on
// screen, visible, and unreadable.
//
// Row 1 is the defect: at 160px every empty-state sentence must be wide enough to read and must not be clipped.
// Row 2 is the other half: at 320px the icon must still sit beside the sentence, so the fix is the narrow case
// only and cannot be "always stack".
const assert = require('node:assert');
const fx = require('./vp-fixtures.cjs');

const IDS = ['#favList .lib-empty', '#laterList .lib-empty', '#musicQueue .lib-empty', '#continueEmpty'];

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8312', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(600);
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  // the library hints are written in after the first video loads, so wait for the text, not a fixed delay
  await p.waitForFunction(() => {
    const s = document.querySelector('#favList .lib-empty span:not(.lib-empty-ic)');
    return s && (s.textContent || '').trim().length > 10;
  }, null, { timeout: 20000 });

  const read = () => p.evaluate((ids) => {
    const out = [];
    for (const sel of ids) {
      const el = document.querySelector(sel);
      if (!el || el.hidden || !el.getClientRects().length) continue;
      const span = el.querySelector('span:not(.lib-empty-ic)');
      const ic = el.querySelector('.lib-empty-ic');
      if (!span) continue;
      const r = span.getBoundingClientRect(), ri = ic ? ic.getBoundingClientRect() : null;
      out.push({
        text: (span.textContent || '').trim().slice(0, 40),
        cw: Math.round(span.clientWidth), sw: Math.round(span.scrollWidth),
        top: Math.round(r.top), bottom: Math.round(r.bottom), left: Math.round(r.left),
        icTop: ri ? Math.round(ri.top) : null, icBottom: ri ? Math.round(ri.bottom) : null,
        icLeft: ri ? Math.round(ri.left) : null, icRight: ri ? Math.round(ri.right) : null,
      });
    }
    return out;
  }, IDS);

  const narrow = await read();
  assert.ok(narrow.length >= 3, 'expected at least three visible empty-state hints at 160px, saw ' + narrow.length + ': ' + JSON.stringify(narrow));

  // Row 1: readable width, nothing clipped.
  for (const e of narrow) {
    assert.ok(e.cw >= 60, 'empty-state sentence squeezed to ' + e.cw + 'px at a 160px viewport: "' + e.text + '"');
    assert.ok(e.sw <= e.cw + 2, 'empty-state sentence clipped at a 160px viewport: "' + e.text + '" needs ' + e.sw + 'px in ' + e.cw + 'px');
  }

  // Row 2: at 320px the icon stays beside the sentence, so the fix is a narrow-width rule and not a global one.
  await p.setViewportSize({ width: 320, height: 800 });
  await p.waitForTimeout(500);
  const wide = await read();
  const withIcon = wide.filter((e) => e.icTop !== null);
  assert.ok(withIcon.length >= 1, 'no empty-state hint with an icon at 320px, so row 2 would assert nothing');
  for (const e of withIcon) {
    const overlap = Math.min(e.bottom, e.icBottom) - Math.max(e.top, e.icTop);
    assert.ok(e.left >= e.icRight - 1 && overlap > 0, 'the icon no longer sits beside the sentence at 320px: "' + e.text + '" iconRight=' + e.icRight + ' textLeft=' + e.left + ' verticalOverlap=' + overlap);
  }

  console.log('PASS round8312: ' + narrow.length + ' empty-state sentences readable at a 160px viewport (min width ' + Math.min(...narrow.map((e) => e.cw)) + 'px), ' + withIcon.length + ' icon inline at 320px');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

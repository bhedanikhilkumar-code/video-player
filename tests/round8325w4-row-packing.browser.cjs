// Round 8325 (worker 4): eighteen selects were packed into 30-53px of a 74px row, narrower than their own chevron.
//
// Measured at a 160px viewport before this round: thirteen selects with `flex: 1 1 0%` sharing a 74px nowrap flex row
// with a button (#wpSel0-6 in #wpDays .wp-d, #wvSel0-2, #wvPer, #ytSrc in #ytTakeCard .wv-r) came out 30px wide with a
// 0px text box; #edCue262 and #czCue262 sat at their intrinsic 30px in a block card; #remVid517 (30px), #switchRate431
// and #dwellTime432 (53px) were `flex: 0 1 auto` in wrapping rows. With a 22px arrow gutter and 6px left padding, a
// 30px control has nothing left for its text, and a 53px one shows two glyphs.
//
// Row 1: every visible select on the page has at least 30px of text box (no exclusions - this is the group round 8324
//        named and left alone).
// Row 2: no select is narrower than 60px, so the chevron and the text can both fit.
// Row 3: no select is taller than 200px, and the narrow gutter still wins.
const assert = require('node:assert');

require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 160, height: 800 });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r8325', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(2500);

  const sels = await p.evaluate(() => {
    const px = (v) => parseFloat(v) || 0;
    const cv = document.createElement('canvas').getContext('2d');
    return Array.from(document.querySelectorAll('select')).filter((e) => e.getClientRects().length).map((e) => {
      const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
      cv.font = cs.font;
      const content = Math.round(e.clientWidth - px(cs.paddingLeft) - px(cs.paddingRight));
      const nw = cv.measureText('n').width || 1;
      return { id: e.id || '(no id)', w: Math.round(b.width), h: Math.round(b.height), content: content,
        glyphs: Math.floor(content / nw), padR: cs.paddingRight };
    });
  });

  assert.ok(sels.length >= 40, 'expected the page\'s selects to be measurable, measured ' + sels.length);
  const noRoom = sels.filter((s) => s.content < 30);
  assert.deepStrictEqual(noRoom.map((s) => '#' + s.id + ' ' + s.w + 'px wide, content ' + s.content + 'px'), [], 'selects with under 30px of text box');
  const thin = sels.filter((s) => s.w < 60);
  assert.deepStrictEqual(thin.map((s) => '#' + s.id + ' ' + s.w + 'px wide'), [], 'selects narrower than 60px');
  const tall = sels.filter((s) => s.h > 200);
  assert.deepStrictEqual(tall.map((s) => '#' + s.id + ' ' + s.w + 'x' + s.h), [], 'selects taller than 200px');
  const gutter = sels.filter((s) => s.padR !== '22px');
  assert.deepStrictEqual(gutter.map((s) => '#' + s.id + ' padding-right ' + s.padR), [], 'the narrow gutter did not win on these selects');

  const named = ['wpSel0','wpSel1','wpSel2','wpSel3','wpSel4','wpSel5','wpSel6','wvSel0','wvSel1','wvSel2','wvPer','ytSrc','edCue262','czCue262','remVid517','switchRate431','dwellTime432'];
  const found = named.map((id) => sels.find((s) => s.id === id)).filter(Boolean);
  assert.ok(found.length >= 15, 'expected the named slivers on the page, found ' + found.length);
  assert.deepStrictEqual(found.filter((s) => s.w < 55).map((s) => '#' + s.id + ' ' + s.w + 'px'), [], 'named slivers still narrower than a line');

  console.log('PASS round8325: ' + sels.length + ' selects, narrowest ' + Math.min(...sels.map((s) => s.w)) + 'px wide with '
    + Math.min(...sels.map((s) => s.content)) + 'px of text box (~' + Math.min(...sels.map((s) => s.glyphs)) + ' glyphs at 16px), '
    + found.length + ' named slivers now at least ' + Math.min(...found.map((s) => s.w)) + 'px wide, tallest '
    + Math.max(...sels.map((s) => s.h)) + 'px, gutter 22px');
  process.exit(0);
}).catch((e) => { console.error(e); process.exit(1); });

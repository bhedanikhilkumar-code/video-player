// Round 9211 (worker 8): at a 32px browser default the mix builder's "Minutes I have" field cut its second digit and
// the Order select beside it cut its own value. The card's grid gave the label column auto and the field the rest, so
// when the text grew the label ate the field: 66 wide holding "30" at 32px, content box 36 and the number 51.
// The breakpoint is in em, which follows the browser's default font size, so the fields stack exactly when the text
// needs it - not at a px width that would miss a large setting. Both controls are checked, because the row is broken
// either way if only one of them is fixed, and the page-wide scrollWidth assertion stays so the space cannot be
// bought by letting the card overflow.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, c, boot }) => {
  const cdp = await c.newCDPSession(p);
  await cdp.send('Page.enable');
  await p.setViewportSize({ width: 360, height: 640 });
  const measure = () => p.evaluate(() => {
    const card = document.getElementById('mixCard');
    if (card) { card.open = true; card.dispatchEvent(new Event('toggle')); }
    const min = document.getElementById('mxMin'), ord = document.getElementById('mxOrd');
    if (!min || !ord) return null;
    const cv = document.createElement('canvas').getContext('2d');
    const textWidth = (el) => { const cs = getComputedStyle(el); cv.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily; return cv.measureText(el.textContent.trim() || el.value).width; };
    const box = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      return { w: Math.round(r.width), h: Math.round(r.height), top: Math.round(r.top), x: Math.round(r.left),
        sw: el.scrollWidth, cw: el.clientWidth, fs: parseFloat(cs.fontSize),
        padL: parseFloat(cs.paddingLeft) || 0, padR: parseFloat(cs.paddingRight) || 0, val: el.value }; };
    const minL = document.getElementById('mxMinL'), ordL = document.getElementById('mxOrdL');
    const ordText = ord.options[ord.selectedIndex] ? ord.options[ord.selectedIndex].textContent : '';
    cv.font = getComputedStyle(ord).fontWeight + ' ' + getComputedStyle(ord).fontSize + ' ' + getComputedStyle(ord).fontFamily;
    return { docFs: parseFloat(getComputedStyle(document.documentElement).fontSize), min: box(min), ord: box(ord),
      minLabelTop: Math.round(minL.getBoundingClientRect().top), ordLabelTop: Math.round(ordL.getBoundingClientRect().top),
      minLabelH: Math.round(minL.getBoundingClientRect().height), ordLabelH: Math.round(ordL.getBoundingClientRect().height),
      ordText: ordText, ordTextW: Math.round(cv.measureText(ordText).width), ordPad: parseFloat(getComputedStyle(ord).paddingLeft) || 0,
      vw: innerWidth, bodyScroll: document.body.scrollWidth };
  });
  const runs = {};
  for (const size of [16, 32]) {
    await cdp.send('Page.setFontSizes', { fontSizes: { standard: size, fixed: size } });
    await boot();
    await p.waitForTimeout(500);
    const d = await measure();
    assert.ok(d, 'the mix builder fields are in the page');
    assert.ok(Math.abs(d.docFs - size) < 0.6, 'the ' + size + 'px default took effect (documentElement ' + d.docFs + ')');
    runs[size] = d;
  }
  // the field shows its whole value: content box at least as wide as the digits it holds
  const f = runs[32].min;
  assert.ok(f.sw <= f.cw + 1, 'the minutes field shows its whole value at a 32px default (' + f.sw + ' of ' + f.cw + ' content, ' + f.w + ' wide, ' + f.fs + 'px text, value ' + f.val + ')');
  // the select shows its whole value: its box holds the selected option's text plus its own padding and arrow
  const o = runs[32].ord;
  assert.ok(o.w >= runs[32].ordTextW + runs[32].ordPad * 2 + 20, 'the Order select shows "' + runs[32].ordText + '" at a 32px default (' + o.w + ' wide, the text ' + runs[32].ordTextW + ', padding ' + runs[32].ordPad + ')');
  // and it stacks rather than sharing the row, which is what bought the width
  assert.ok(runs[32].min.top >= runs[32].minLabelTop + runs[32].minLabelH - 2, 'the field sits on its own row at 32 (label ends ' + (runs[32].minLabelTop + runs[32].minLabelH) + ', field starts ' + runs[32].min.top + ')');
  assert.ok(runs[32].ord.top >= runs[32].ordLabelTop + runs[32].ordLabelH - 2, 'the select sits on its own row at 32 (label ends ' + (runs[32].ordLabelTop + runs[32].ordLabelH) + ', select starts ' + runs[32].ord.top + ')');
  // nothing overflowed sideways to get there
  assert.ok(runs[32].bodyScroll <= runs[32].vw + 0.5, 'no sideways overflow at 32 (body ' + runs[32].bodyScroll + ' of ' + runs[32].vw + ')');
  // and the ordinary 16px layout is unchanged: label and field still share a row
  // same row at 16: the label sits inside the field's vertical span, not above it. The tops differ by a few px because
  // the field is the taller of the two and the grid centres them, which is the layout working, not breaking.
  const inRow = (d, labelTop, labelH) => labelTop >= d.top - 2 && labelTop + labelH <= d.top + d.h + 2;
  assert.ok(inRow(runs[16].min, runs[16].minLabelTop, runs[16].minLabelH), 'at 16 the field still shares the row with its label (label ' + runs[16].minLabelTop + '..' + (runs[16].minLabelTop + runs[16].minLabelH) + ', field ' + runs[16].min.top + '..' + (runs[16].min.top + runs[16].min.h) + ')');
  assert.ok(inRow(runs[16].ord, runs[16].ordLabelTop, runs[16].ordLabelH), 'at 16 the select still shares the row with its label (label ' + runs[16].ordLabelTop + '..' + (runs[16].ordLabelTop + runs[16].ordLabelH) + ', select ' + runs[16].ord.top + '..' + (runs[16].ord.top + runs[16].ord.h) + ')');
  assert.ok(runs[16].bodyScroll <= runs[16].vw + 0.5, 'no sideways overflow at 16 (body ' + runs[16].bodyScroll + ' of ' + runs[16].vw + ')');
  console.log('PASS the mix fields show their whole value at a 32px default and keep the two-column layout at 16');
  for (const size of [16, 32]) {
    const d = runs[size];
    console.log('  ' + size + 'px default: field ' + d.min.w + 'x' + d.min.h + ' content ' + d.min.cw + ' value ' + d.min.sw + ' at ' + d.min.fs + 'px; select ' + d.ord.w + ' holding "' + d.ordText + '" (' + d.ordTextW + ' + padding); body ' + d.bodyScroll + ' of ' + d.vw);
  }
});

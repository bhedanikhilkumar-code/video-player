const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3510: the car stage's transport strip is five buttons that wrap. On a phone in portrait the widths add
// up to 408px, so the row broke into two lines at every phone width - three on top with the play button hanging
// off the right edge and two below at 320, and at 390 the "next" button sat alone under the strip. A driver
// reads the row as one unit, so it stays on one line down to 320px, with every control still at least 44px.

const BTNS = '.car-prev, .car-back, .car-play, .car-fwd, .car-next';
async function strip(sel) {
  return p.evaluate(b => {
    const ov = document.getElementById('vpCar287');
    const els = [...ov.querySelectorAll(b)];
    return els.map(e => {
      const r = e.getBoundingClientRect();
      return {
        cls: (e.className || '').toString().split(' ').filter(c => c.startsWith('car-')).join('.'),
        text: (e.textContent || '').trim(),
        top: Math.round(r.top), left: Math.round(r.left), right: Math.round(r.right), bottom: Math.round(r.bottom),
        w: Math.round(r.width), h: Math.round(r.height),
        clipX: e.scrollWidth - e.clientWidth, clipY: e.scrollHeight - e.clientHeight,
      };
    });
  }, sel);
}

for (const [w, h] of [[320, 568], [360, 800], [390, 844], [414, 896]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
  });
  await p.goto('http://localhost:8538/?cb=r3510', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
  await p.waitForTimeout(700);

  const rows = await strip(BTNS);
  assert.equal(rows.length, 5, w + 'x' + h + ': the strip is missing controls');
  // one row means every control shares a vertical centre (play is taller, so tops alone would differ)
  const mids = rows.map(r => Math.round((r.top + r.bottom) / 2));
  const spread = Math.max(...mids) - Math.min(...mids);
  assert.ok(spread <= 2, w + 'x' + h + ': the transport strip wraps - centres ' + JSON.stringify(mids) + ' span ' + spread + 'px');

  for (const r of rows) {
    assert.ok(r.w >= 44 && r.h >= 44, w + 'x' + h + ': ' + r.cls + ' is ' + r.w + 'x' + r.h + ', under the 44px tap target');
    assert.ok(r.clipX <= 0 && r.clipY <= 0, w + 'x' + h + ': ' + r.cls + ' clips its glyph by ' + Math.max(r.clipX, r.clipY) + 'px');
    assert.ok(r.left >= 0 && r.right <= w, w + 'x' + h + ': ' + r.cls + ' runs off screen (' + r.left + '-' + r.right + ')');
  }
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const a = rows[i], b = rows[j];
    const ox = Math.min(a.right, b.right) - Math.max(a.left, b.left);
    const oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
    assert.ok(!(ox > 2 && oy > 2), w + 'x' + h + ': ' + a.cls + ' overlaps ' + b.cls + ' by ' + ox + 'x' + oy);
  }
  // the row order stays prev, back, play, forward, next left to right
  const lefts = rows.map(r => r.left);
  assert.deepEqual(lefts, [...lefts].sort((a, b) => a - b), w + 'x' + h + ': the strip is out of order');
}

assert.deepEqual(errors, []);
console.log('PASS: the car stage\'s five transport controls stay on one line, in order, at least 44px each and fully on screen from 320px up.');
});

const fx=require('./vp-fixtures.cjs');
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3515: on a phone held in landscape with the browser's chrome up, the stage's own height is around
// 240-280px. Its content needed more than that, so the stage scrolled and the exit chip sat below the fold:
// at 480x240 the chip was at 219-275 in a 240px window, with 47px of scroll under it. The one screen that must
// never need scrolling needed it to leave. Short heights get their own, tighter layout.

async function openAt(w, h, lang, bigText) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(([l, b]) => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: l, langPick360: true, lowFxHinted: true, bigText: b }));
  }, [lang, bigText]);
  await p.goto('http://localhost:8538/?cb=r3515', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.addStyleTag({ content: 'html{scroll-behavior:auto!important}' });
  await p.setInputFiles('#lpFile', fx.clip('sample.mp4', 5));
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const b = document.getElementById('carBtn287'); b.scrollIntoView({ block: 'center', behavior: 'instant' }); b.focus(); b.click(); });
  await p.waitForTimeout(700);
}

for (const [w, h, lang, big] of [[480, 240, 'en', false], [568, 260, 'en', false], [640, 280, 'en', false], [480, 240, 'hi', false], [480, 240, 'en', true]]) {
  await openAt(w, h, lang, big);
  const tag = w + 'x' + h + ' ' + lang + (big ? ' bigtext' : '');
  const r = await p.evaluate(() => {
    const ov = document.getElementById('vpCar287');
    const els = [...ov.querySelectorAll('.car-title, .car-prev, .car-back, .car-play, .car-fwd, .car-next, .car-vol, .car-exit')];
    const boxes = els.map(e => { const b = e.getBoundingClientRect(); return { c: e.className.toString().split(' ').filter(x => x.startsWith('car')).join('.'), l: Math.round(b.left), t: Math.round(b.top), r: Math.round(b.right), b: Math.round(b.bottom), h: Math.round(b.height) }; });
    return { vh: innerHeight, vw: innerWidth, scroll: ov.scrollHeight - ov.clientHeight, boxes, active: ov.contains(document.activeElement) };
  });
  assert.ok(r.active, tag + ': the stage did not take focus');
  assert.ok(r.scroll <= 0, tag + ': the stage scrolls ' + r.scroll + 'px, so the exit chip is below the fold');
  for (const b of r.boxes) {
    assert.ok(b.t >= -0.5 && b.b <= r.vh + 0.5, tag + ': ' + b.c + ' is off screen (' + b.t + '-' + b.b + ' in ' + r.vh + 'px)');
    assert.ok(b.l >= -0.5 && b.r <= r.vw + 0.5, tag + ': ' + b.c + ' runs off the side (' + b.l + '-' + b.r + ' in ' + r.vw + 'px)');
  }
  for (const b of r.boxes.filter(x => x.c !== 'car-title' && x.c !== 'car-vol')) {
    assert.ok(b.h >= 44, tag + ': ' + b.c + ' is ' + b.h + 'px tall, under the 44px tap target');
  }
  const strip = r.boxes.filter(b => /car-(prev|back|play|fwd|next)/.test(b.c));
  const mids = strip.map(b => Math.round((b.t + b.b) / 2));
  assert.ok(Math.max(...mids) - Math.min(...mids) <= 2, tag + ': the transport strip wraps at this height');
}

assert.deepEqual(errors, []);
console.log('PASS: the car stage fits a 240-280px tall landscape window with no scroll, the exit chip on screen, and every control still at least 44px.');
});

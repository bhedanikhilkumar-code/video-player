const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
// Round 3524: the back-to-top button is a 36px circle that carries an invisible 44px square so it can be hit.
// The target cleared the floor, but the button a thumb aims at is the smallest thing in a strip of chips - the
// app's own chips and the car stage's controls are 44. It is a 44px circle now, and the strip it sits in has not
// grown: the band is still the same height and the chip row has not moved.

for (const [w, h] of [[390, 844], [320, 568]]) {
  await p.setViewportSize({ width: w, height: h });
  await p.evaluate(() => { localStorage.clear(); localStorage.setItem('vp-tour.v1', '1'); localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true })); });
  await p.goto('http://localhost:8538/?cb=r3524', { waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => window.__vpMainOk325);
  await p.waitForTimeout(700);
  await p.evaluate(() => window.scrollTo(0, Math.round(document.body.scrollHeight * 0.5)));
  await p.waitForTimeout(1400);

  const s = await p.evaluate(() => {
    const b = document.getElementById('toTop');
    const r = b.getBoundingClientRect();
    const band = document.getElementById('featBand').getBoundingClientRect();
    const nav = document.getElementById('featNav').getBoundingClientRect();
    const hit = (x, y) => { const el = document.elementFromPoint(x, y); return el ? (el.id || el.tagName) : 'none'; };
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    return {
      shown: b.classList.contains('show'),
      box: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      bandH: Math.round(band.height),
      navLeft: Math.round(nav.left), btnRight: Math.round(r.right),
      hit: { c: hit(cx, cy), up: hit(cx, cy - 19), down: hit(cx, cy + 19), left: hit(cx - 19, cy), corner: hit(r.left + 3, r.top + 3) },
      inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
    };
  });
  const tag = w + 'x' + h;
  assert.equal(s.shown, true, tag + ': the button is not showing after a scroll');
  assert.ok(s.box[2] >= 44 && s.box[3] >= 44, tag + ': the button is ' + s.box[2] + 'x' + s.box[3] + ', under the 44px the app uses for its own controls');
  assert.ok(s.inside, tag + ': the button is off screen');
  assert.ok(s.bandH <= 60, tag + ': the strip grew to ' + s.bandH + 'px to fit the button');
  assert.ok(s.btnRight <= s.navLeft + 1, tag + ': the button now overlaps the chip row (' + s.btnRight + ' > ' + s.navLeft + ')');
  assert.equal(s.hit.c, 'toTop', tag + ': the button does not take the press at its centre');
  assert.equal(s.hit.up, 'toTop', tag + ': the button does not take a press 19px above its centre');
  assert.equal(s.hit.left, 'toTop', tag + ': the button does not take a press 19px left of its centre');
}

assert.deepEqual(errors, []);
console.log('PASS: the back-to-top button is a 44px control, it takes the press across that area, and the strip it sits in has not grown or pushed the chips.');
});

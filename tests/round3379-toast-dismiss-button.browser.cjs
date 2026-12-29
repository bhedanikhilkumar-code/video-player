// Round 3379: the note keeps tap-to-dismiss without eating taps meant for the page.
// Making the note transparent to touches (round 3378) removed the old tap-anywhere-to-dismiss
// gesture. A finger-sized x inside the note brings it back: it takes a real touch, the rest of the
// box stays transparent, and the auto-hide timer still closes a note nobody touches. The x is a
// flex item, so it cannot hang outside a note whose width depends on its text.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, c, errors }) => {
  const cdp = await c.newCDPSession(p);
  const tapAt = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await p.waitForTimeout(70);
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  for (const w of [320, 390]) {
    await p.setViewportSize({ width: w, height: w === 320 ? 568 : 844 });
    await p.waitForTimeout(300);
    await p.evaluate(() => window.toast('Saved to your library'));
    await p.waitForTimeout(750);
    const box = await p.evaluate(() => {
      const t = document.getElementById('vpToast'), x = document.getElementById('vpToastClose');
      if (!x) return null;
      const r = x.getBoundingClientRect(), tr = t.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      const under = document.elementFromPoint(tr.left + 10, tr.top + 8);
      return { w: Math.round(r.width), h: Math.round(r.height),
        note: [Math.round(tr.left), Math.round(tr.right), Math.round(tr.top), Math.round(tr.bottom)],
        btn: [Math.round(r.left), Math.round(r.right), Math.round(r.top), Math.round(r.bottom)],
        inside: r.left >= tr.left - 0.5 && r.right <= tr.right + 0.5 && r.top >= tr.top - 0.5 && r.bottom <= tr.bottom + 0.5,
        hit: hit ? (hit.id || hit.tagName.toLowerCase()) : null,
        under: under ? (under.id || under.tagName.toLowerCase()) : null,
        x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
    });
    assert.ok(box, 'the note has a dismiss button at ' + w + 'px');
    assert.ok(box.w >= 44 && box.h >= 44, 'the dismiss button is finger sized at ' + w + 'px (' + JSON.stringify(box) + ')');
    assert.ok(box.inside, 'the dismiss button sits inside the note at ' + w + 'px (' + JSON.stringify(box) + ')');
    assert.equal(box.hit, 'vpToastClose', 'the dismiss button takes a touch at ' + w + 'px (' + JSON.stringify(box) + ')');
    assert.notEqual(box.under, 'vpToast', 'the rest of the note is transparent to touches at ' + w + 'px (' + JSON.stringify(box) + ')');
    await tapAt(box.x, box.y);
    await p.waitForTimeout(400);
    const closed = await p.evaluate(() => document.getElementById('vpToast').classList.contains('show'));
    assert.equal(closed, false, 'a real touch on the x closes the note at ' + w + 'px');
  }
  // The timer fallback still closes a note nobody touches.
  await p.evaluate(() => window.toast('Saved to your library', 900));
  await p.waitForTimeout(1400);
  const auto = await p.evaluate(() => document.getElementById('vpToast').classList.contains('show'));
  assert.equal(auto, false, 'a note nobody touches still closes on its own timer');
  assert.deepEqual(errors, []);
  console.log('PASS the note has a finger-sized dismiss x inside it at 320 and 390, its box stays transparent, and the timer still runs');
});

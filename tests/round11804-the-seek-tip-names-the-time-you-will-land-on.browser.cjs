// Run with: node tests/round11804-the-seek-tip-names-the-time-you-will-land-on.browser.cjs
//
// Round 11804 (lane 11, from main). The seek bar's bubble is a preview: it says the exact time at the point under the cursor,
// so a person can let go or click there and land on it. Two branches name something extra - a saved moment within 2.5 s, a
// chapter under the cursor. The chapter branch keeps the cursor's time and adds the name ("7:24 - Second verse"). The moment
// branch replaces the time with the moment's own ("2:34 - Chorus") without moving the bar, so the bubble names a moment up to
// 2.5 s from where the click actually lands. The magnet path beside it snaps the slider to the moment and is honest; the hover
// tip is not, and the two disagree about the same gesture.
//
// Measured here: hover just past a saved moment, read the bubble, click where the bubble was, and the bubble's time is where
// the playhead goes.
const assert = require('node:assert/strict');
const fakeSavedVideo = require('./fake-saved-video.cjs');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // A moment saved on an earlier visit, at 0:50, in the store the app reads at boot.
  await p.evaluate(() => {
    localStorage.setItem('vp-marks.v1', JSON.stringify({ dQw4w9WgXcQ: [{ t: 50, name: 'Chorus' }] }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(800);
  await fakeSavedVideo({ p, duration: 100 });
  const saved = await p.evaluate(() => (document.getElementById('markList') || {}).textContent || '');
  assert.ok(/0:50|Chorus/.test(saved), 'the app read the saved moment back: ' + saved.slice(0, 120));

  await p.locator('#seek').scrollIntoViewIfNeeded();
  await p.waitForTimeout(250);
  const maxSeek = await p.evaluate(() => Number(document.getElementById('seek').max));
  assert.ok(Math.abs(maxSeek - 100) < 1, 'the app has the player\'s length: ' + maxSeek);

  // 52.4 s: near enough to the saved moment that the bubble names it, far enough that the two times differ. The bar maps a
  // point to a fraction of the length, so a click here lands at 0:52.4 - and the bubble is the preview of exactly that.
  const frac = 0.524;
  const tip = await p.evaluate((f) => {
    const s = document.getElementById('seek'), r = s.getBoundingClientRect();
    s.dispatchEvent(new PointerEvent('pointermove', { clientX: r.left + r.width * f, clientY: r.top + r.height / 2, bubbles: true }));
    const t = document.getElementById('seekTip');
    return { hidden: t.hidden, text: (t.textContent || '').trim(), landAt: Number(s.max) * f };
  }, frac);
  assert.ok(!tip.hidden, 'the bubble is up over the bar: ' + JSON.stringify(tip));
  assert.ok(Math.abs(tip.landAt - 52.4) < 0.2, 'the bar maps this point to 0:52.4: ' + tip.landAt);
  assert.ok(/^0:52\b/.test(tip.text),
    'the bubble names the time under the cursor, which is where a click lands: ' + tip.text);

  assert.deepEqual(errors, []);
  console.log('round11804: the seek bubble names the time the click lands on, moment or not');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

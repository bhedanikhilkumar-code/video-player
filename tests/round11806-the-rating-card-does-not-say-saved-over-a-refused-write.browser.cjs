// Run with: node tests/round11806-the-rating-card-does-not-say-saved-over-a-refused-write.browser.cjs
//
// Round 11806 (lane 11, back on channels/ratings/feed). The "Enjoyed it? Tap a star" card that appears when a favourite
// finishes writes the rating with localStorage.setItem inside a try/catch - and the catch warns and then falls through to
// "Rating saved: N/5" and closes the card. So on a device that refuses the write (storage full, or storage blocked for the
// site) the person is told the rating was saved, the card disappears, and the rating is gone at the next open: the app takes
// the only control that could retry it away at the same moment it lies about the result.
//
// The two other writers of the same store get this right - the rating badge steps back to the truth and the Rate backlog card
// returns before its note - so this is the third copy of one rule and the only one that announces a save it did not make.
//
// Driven through the app's real path: the fake player posts onStateChange 0 from inside its own frame, the card appears for a
// favourite, and the write is refused by stubbing Storage.prototype.setItem for one key.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  // The page is already booted here, so both patches go on the live page rather than through addInitScript, which would only
  // reach the next navigation.
  await p.evaluate(() => {
    // The note line keeps its last text after a note expires, so reading #vpToast can read a note that is long gone. Every
    // note is recorded here as it appears, and the guard reads the log.
    window.__toastLog = [];
    try {
      new MutationObserver(() => {
        const el = document.getElementById('vpToast');
        if (!el) return;
        const t = (el.textContent || '').trim();
        if (t && window.__toastLog[window.__toastLog.length - 1] !== t) window.__toastLog.push(t);
      }).observe(document.documentElement, { subtree: true, childList: true, characterData: true });
    } catch (e) {}
    window.__refuseRate = 0;
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) {
      if (k === 'vp-rate.v1' && window.__refuseRate > 0) { window.__refuseRate--; throw new DOMException('quota', 'QuotaExceededError'); }
      return orig.apply(this, arguments);
    };
  });
  const fake = require('./fake-player-iframe.cjs');
  await fake.install(p);
  await p.fill('#linkInput', 'https://www.youtube.com/watch?v=dQw4w9WgXcQ');
  await p.click('#loadBtn');
  await p.waitForTimeout(1800);
  await p.click('#favBtn');
  await p.waitForTimeout(600);

  const frame = p.frames().find((f) => /youtube/.test(f.url()));
  assert.ok(frame, 'the fake player frame is there');
  await frame.evaluate(() => { reply({ event: 'onStateChange', info: 0 }); });
  await p.waitForTimeout(900);

  const card = () => p.evaluate(() => {
    const c = document.querySelector('.rate-after281');
    return { open: !!c, stars: c ? [...c.querySelectorAll('.rate-star')].length : 0,
      toasts: window.__toastLog.slice(),
      stored: localStorage.getItem('vp-rate.v1') };
  });
  const shown = await card();
  assert.equal(shown.open, true, 'the rating card is up for a finished favourite: ' + JSON.stringify(shown));
  assert.ok(shown.stars >= 5, 'with its five stars: ' + JSON.stringify(shown));

  // Only what the tap itself says: the log starts empty here.
  await p.evaluate(() => { window.__toastLog = []; });

  // The device refuses the write.
  await p.evaluate(() => { window.__refuseRate = 1; });
  await p.evaluate(() => document.querySelector('.rate-after281 .rate-star').click());
  await p.waitForTimeout(3000);

  const refused = await card();
  assert.ok(!refused.toasts.some((t) => /Rating saved/.test(t)),
    'nothing claims the rating was saved when the store refused it: ' + JSON.stringify(refused.toasts));
  assert.ok(refused.toasts.some((t) => /Could not save|storage/i.test(t)),
    'the app storage line says the write was refused: ' + JSON.stringify(refused.toasts));
  assert.equal(refused.open, true, 'and the card stays up, because it is the only way to retry: ' + JSON.stringify(refused));
  assert.ok(!/dQw4w9WgXcQ/.test(refused.stored || ''), 'and the store holds no rating: ' + refused.stored);

  // The refusal is over; the same tap now saves and says so. The storage note holds the line for six seconds, so the note
  // this tap queues behind it needs longer than the note itself to be seen.
  await p.evaluate(() => { window.__toastLog = []; document.querySelector('.rate-after281 .rate-star').click(); });
  await p.waitForTimeout(8000);
  const saved = await card();
  assert.ok(saved.toasts.some((t) => /Rating saved: 1\/5/.test(t)), 'a write that lands says so: ' + JSON.stringify(saved.toasts));
  assert.ok(/dQw4w9WgXcQ/.test(saved.stored || ''), 'and the store holds it: ' + saved.stored);
  assert.equal(saved.open, false, 'and the card closes now that the rating is kept: ' + JSON.stringify(saved));

  assert.deepEqual(errors, []);
  console.log('round11806: the rating card says saved only when the store kept the rating, and stays up when it did not');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

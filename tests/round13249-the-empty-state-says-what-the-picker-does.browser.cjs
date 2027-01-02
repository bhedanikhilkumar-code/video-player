// Round 13249 (worker 8): the local player with nothing picked said nothing about what picking does. The sentence that does
// - "Files stay on this device. Pick files again after a reload." - lived inside #lpQueueWrap, which is hidden until
// something is picked, so it was invisible in exactly the state where a person is deciding whether to pick anything.
// Asserted here: with nothing picked the hint is visible, sits under the pick row, and still says it; with one file picked it
// is still there and says the same thing, so the move did not trade one hidden state for another.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.setViewportSize({ width: 360, height: 640 });
  await boot();
  const read = async (label) => {
    for (let i = 0; i < 4; i++) await p.waitForTimeout(200);
    const m = await p.evaluate(() => {
      const box = (e) => { if (!e) return null; const b = e.getBoundingClientRect(); return { t: Math.round(b.top), b: Math.round(b.bottom), w: Math.round(b.width), h: Math.round(b.height) }; };
      const hint = document.getElementById('lpQueueHint'), pick = document.getElementById('lpPickRow');
      const wrap = document.getElementById('lpQueueWrap');
      const vis = hint && typeof hint.checkVisibility === 'function' ? hint.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true }) : null;
      return { vw: innerWidth, vh: innerHeight, rows: document.getElementById('lpQueue').children.length,
        wrapHidden: wrap ? wrap.hidden : null, hintText: hint ? (hint.textContent || '').trim() : null,
        hintBox: box(hint), hintVisible: vis, pickBox: box(pick), inWrap: !!(hint && wrap && wrap.contains(hint)) };
    });
    console.log(label + ' ' + JSON.stringify(m));
    return m;
  };
  await p.evaluate(() => document.getElementById('lpPickRow').scrollIntoView({ block: 'center' }));
  const a = await read('A nothing-picked');
  assert.equal(a.rows, 0, 'the queue is not empty, so this reading is not the empty state - ' + a.rows);
  assert.ok(a.hintVisible, 'with nothing picked the hint is not visible - checkVisibility ' + a.hintVisible);
  assert.ok(a.hintBox && a.hintBox.w > 0 && a.hintBox.h > 0, 'the hint has no box in the empty state - ' + JSON.stringify(a.hintBox));
  assert.ok(/Files stay on this device/.test(a.hintText || ''), 'the hint does not carry its sentence - ' + a.hintText);
  assert.ok(a.hintBox.b <= a.pickBox.t + 2, 'the hint does not sit directly above the pick row - hint bottom ' + a.hintBox.b + ', pick row top ' + a.pickBox.t);
  await p.screenshot({ path: '/downloads/lp-empty-hint.png' });
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 30000 });
  await p.evaluate(() => document.getElementById('lpPickRow').scrollIntoView({ block: 'center' }));
  const b = await read('B one-file');
  assert.equal(b.rows, 1, 'the file did not reach the queue - ' + b.rows);
  assert.ok(b.hintVisible, 'with a file picked the hint disappeared - checkVisibility ' + b.hintVisible);
  assert.equal(b.hintText, a.hintText, 'the hint changed its words between the two states - ' + b.hintText);
  console.log('PASS the hint that says the files stay on the device is visible before anything is picked and after');
});

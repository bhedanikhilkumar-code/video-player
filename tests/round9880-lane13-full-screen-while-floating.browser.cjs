// Run with: node tests/round9880-lane13-full-screen-while-floating.browser.cjs
//
// Round 9880 (lane 13): the Full screen chip brings the floating video back into the page.
//
// While a local file plays in the browser's own picture-in-picture window, the page's Full screen chip still offers
// itself. Measured: pressing it put the page's player area into full screen - fullscreenElement was #lpFullWrap and the
// chip had turned into "Exit full screen" - while the video itself stayed in the small floating window, so the full
// screen the person asked for was an empty player. Pressing the video's own full screen control in that state closes
// the floating window and shows the video, so the browser is not refusing; the page simply asked for the wrong thing
// first.
const assert = require('node:assert/strict');
const fixture = require('./round548-video-fixture.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(fixture());
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.readyState >= 2; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.muted = true; return v.play().catch(() => {}); });
  await p.waitForTimeout(1500);

  await p.evaluate(() => document.getElementById('lpPip').click());
  await p.waitForFunction(() => !!document.pictureInPictureElement, null, { timeout: 10000 });

  await p.evaluate(() => document.getElementById('lpFullBtn').click());
  await p.waitForTimeout(1500);

  const s = await p.evaluate(() => {
    const v = document.getElementById('lpVideo'); const r = v.getBoundingClientRect();
    return {
      inPip: !!document.pictureInPictureElement,
      fs: document.fullscreenElement ? document.fullscreenElement.id : null,
      chip: document.getElementById('lpFullBtn').textContent,
      w: Math.round(r.width), h: Math.round(r.height),
      paused: v.paused
    };
  });

  assert.equal(s.inPip, false, 'the floating window closed, so the video is back in the page');
  assert.equal(s.fs, 'lpFullWrap', 'the page player is the full screen');
  assert.ok(s.w >= 600 && s.h >= 300, 'and the video itself fills that screen, not an empty player: ' + s.w + 'x' + s.h);
  assert.equal(s.paused, false, 'it is still playing');
  assert.equal(s.chip, 'Exit full screen', 'and the chip now offers the way back out');

  assert.deepEqual(errors, []);
  console.log('PASS Full screen while the video floats closes the floating window and shows the video full screen.');
}).catch((e) => { console.error(e); process.exitCode = 1; });

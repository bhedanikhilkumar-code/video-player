// Run: node tests/round13132-double-click-full-screen-is-the-apps-own-screen.browser.cjs
// Round 13132 (lane 13): the app has one full screen and two gestures reach it - the Full screen chip and the F key put
// the app's own surface (#lpFullWrap) up, and a double-click on the video is the gesture most people use. Measured on the
// tip with a real double-click: document.fullscreenElement was the bare <video>, so the chips, the pad and the app's own
// exit control were not on the screen at all. The browser's own control handles that double-click and it wins after the
// app's handler, so the fix corrects the end state rather than the gesture: when something other than the app's surface
// goes full screen, it is left and re-entered on the wrapper.
//
// Three states are driven, because a correction that re-enters has to prove it terminates and has to survive a person
// leaving on purpose: in by a real double-click, out by a deliberate exit (nothing comes back), in again by the chip.
const assert = require('node:assert/strict');

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(700);

  const screen = () => p.evaluate(() => {
    const f = document.fullscreenElement;
    return {
      element: f ? (f.id || f.tagName) : null,
      chips: !!(f && f.querySelector && f.querySelector('#lpFullBtn')),
      pad: !!(f && f.querySelector && f.querySelector('#padBox, #gesturePad, .pad'))
    };
  });

  assert.equal((await screen()).element, null, 'premise: nothing is in full screen before the gesture');

  // 1. the gesture people use: a real double-click on the video
  await p.locator('#lpVideo').dblclick({ timeout: 8000 });
  await p.waitForTimeout(1600);
  const afterDbl = await screen();
  assert.equal(afterDbl.element, 'lpFullWrap',
    'a double-click on the video ends on the app\'s own full screen, not the bare video: ' + JSON.stringify(afterDbl));
  assert.ok(afterDbl.chips, 'and the app\'s own full-screen control is on that screen: ' + JSON.stringify(afterDbl));

  // 2. a person leaving on purpose: the exit is not undone by the correction
  await p.evaluate(() => document.exitFullscreen().catch(() => {}));
  await p.waitForTimeout(1800);
  assert.equal((await screen()).element, null, 'a deliberate exit stays out - the correction does not re-enter it');

  // 3. and the app still enters by its own chip afterwards, so the correction left nothing stuck
  await p.locator('#lpFullBtn').click({ timeout: 8000 });
  await p.waitForTimeout(1400);
  const afterChip = await screen();
  assert.equal(afterChip.element, 'lpFullWrap', 'the chip still enters the app\'s own full screen: ' + JSON.stringify(afterChip));
  await p.evaluate(() => document.exitFullscreen().catch(() => {}));
  await p.waitForTimeout(800);

  assert.deepEqual(errors, []);
}).catch((e) => { console.error(e); process.exitCode = 1; });

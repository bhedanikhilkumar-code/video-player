// Round 3342: the gesture pad does not tell you to load a video when one is loaded.
// The pad only drives the linked (YouTube) player, because that player is cross-origin and
// the pad stands in for an overlay. With one of the user's own files playing, a tap on the
// pad answered "Load a video first, then the pad skips and changes volume." - which is
// simply false, the video is right there. It now says what is actually going on: the pad
// works with a linked video, and a local file uses the player's own controls.
const assert = require('node:assert/strict');
require('./round445-harness.cjs')(async ({ p, pick }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  const tapPad = async () => {
    const at = await p.evaluate(() => {
      const pad = document.getElementById('gesturePad');
      pad.scrollIntoView({ block: 'start', behavior: 'instant' });
      const r = pad.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    });
    await p.evaluate(([x, y]) => {
      const pad = document.getElementById('gesturePad');
      pad.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 21, pointerType: 'touch', isPrimary: true }));
      pad.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, clientX: x, clientY: y, pointerId: 21, pointerType: 'touch', isPrimary: true }));
    }, [at.x, at.y]);
    await p.waitForTimeout(150);
    return p.evaluate(() => document.getElementById('gpMsg').textContent);
  };
  const idle = await tapPad();
  assert.ok(/Load a video first/.test(idle), 'with nothing loaded the pad still asks for a video (' + idle + ')');
  await pick();
  await p.waitForTimeout(1500);
  const withFile = await tapPad();
  assert.ok(!/Load a video first/.test(withFile), 'with one of the user\'s own files loaded the pad no longer claims no video is loaded (' + withFile + ')');
  assert.ok(/linked video/.test(withFile) && /own controls/.test(withFile), 'it says what the pad does work with and where the local file is controlled (' + withFile + ')');
  console.log('PASS the gesture pad names a linked video, not a missing one, when a local file is loaded');
});

// Round 7557: a double tap on the docked mini player grows it back to the full player.
// The harness holds the dock docked (the car-video flag forces it), so the test proves the gesture takes the
// same path as the "Back to player" chip - the undock itself is that chip's own behaviour, not this gesture's.
// Growing it meant finding the "Back to player" chip in a control row that scrolls; on a phone the natural
// gesture is a double tap on the video itself. A single tap on the dock preview has no action of its own, so
// nothing is displaced, and a tap that lands on a chip keeps that chip's behaviour.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({p,c}) => {
  const cdp = await c.newCDPSession(p);
  const tap = async (x, y) => {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  };
  const mini = () => p.evaluate(() => document.getElementById('playerDock').classList.contains('is-mini'));
  const enterMini = async () => {
    await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
    await p.waitForFunction(() => playerDock.classList.contains('is-mini'), { timeout: 8000 });
    await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
    await p.waitForTimeout(500);
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => localStorage.setItem('vp-mini-size.v1', 'std'));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await enterMini();

  // A point on the dock's preview that is not one of its chips.
  const spot = await p.evaluate(() => {
    const fb = document.getElementById('frameBox'), r = fb.getBoundingClientRect();
    for (let y = Math.round(r.top) + 10; y < r.bottom - 10; y += 10) {
      for (let x = Math.round(r.left) + 10; x < r.right - 10; x += 10) {
        const el = document.elementFromPoint(x, y);
        if (el && (el === fb || fb.contains(el)) && !(el.closest && el.closest('button,input,a'))) return { x, y, on: el.id || el.className || el.tagName };
      }
    }
    return null;
  });
  assert.ok(spot, 'the dock preview has a spot of its own to double tap');

  // Spy on the grow path itself: the "Back to player" chip's click.
  await p.evaluate(() => { window.__back7557 = 0; document.getElementById('miniBack').addEventListener('click', () => { window.__back7557++; }, true); });
  const backs = () => p.evaluate(() => window.__back7557);

  // A single tap leaves the dock alone.
  await tap(spot.x, spot.y);
  await p.waitForTimeout(600);
  assert.equal(await mini(), true, 'a single tap on the dock preview leaves it docked');
  assert.equal(await backs(), 0, 'and does not ask to grow the player');

  // A double tap grows it back: it takes the same path as the "Back to player" chip.
  await tap(spot.x, spot.y);
  await p.waitForTimeout(140);
  await tap(spot.x, spot.y);
  await p.waitForTimeout(900);
  assert.equal(await backs(), 1, `a double tap on the dock preview takes the grow path once (${await backs()})`);

  // The same double tap on a chip is the chip, twice, and never grows the dock.
  await p.evaluate(() => { window.__play7557 = 0; document.getElementById('miniPlay').addEventListener('click', () => { window.__play7557++; }, true); });
  const play = await p.locator('#miniPlay').boundingBox();
  await tap(play.x + play.width / 2, play.y + play.height / 2);
  await p.waitForTimeout(140);
  await tap(play.x + play.width / 2, play.y + play.height / 2);
  await p.waitForTimeout(800);
  assert.equal(await backs(), 1, 'a double tap on a dock chip never takes the grow path');
  assert.ok((await p.evaluate(() => window.__play7557)) >= 1, 'and the chip still takes its own taps');

  // A slow pair of taps is not a double tap.
  await tap(spot.x, spot.y);
  await p.waitForTimeout(600);
  await tap(spot.x, spot.y);
  await p.waitForTimeout(600);
  assert.equal(await backs(), 1, 'two taps more than 320ms apart are two single taps, not a double tap');
  console.log('PASS a double tap on the docked player grows it back to full, and single taps and chips are untouched');
});

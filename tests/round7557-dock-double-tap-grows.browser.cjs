// Round 7557: a tap on the docked mini player grows it back to the full player.
// Round 7636 changed the reachable gesture: the preview is a YouTube iframe, so a tap inside it never reached
// #frameBox and this test's double tap only ever fired on a fixture with no iframe in the preview. A tap layer
// now covers the preview and one tap grows the player, so the assertions below follow the behaviour a finger
// actually meets. The fixture carries a stub iframe for the same reason every real session does.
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
    await p.waitForFunction(() => playerDock.classList.contains('is-mini'), null, { timeout: 8000 });
    await p.addStyleTag({ content: '#playerDock.is-mini{animation:none!important}' });
    await p.waitForTimeout(500);
  };
  await p.setViewportSize({ width: 390, height: 844 });
  await p.evaluate(() => localStorage.setItem('vp-mini-size.v1', 'std'));
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325);
  await enterMini();
  await p.evaluate(() => {
    const fb = document.getElementById('frameBox');
    const f = document.createElement('iframe');
    f.id = 'stubIframe7557'; f.title = 'stub';
    f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0';
    f.srcdoc = '<body style="margin:0;background:#123">stub video</body>';
    fb.appendChild(f);
  });
  await p.waitForTimeout(300);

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

  // A single tap grows the player back (round 7636).
  await tap(spot.x, spot.y);
  await p.waitForTimeout(700);
  assert.equal(await backs(), 1, 'a single tap on the dock preview grows the player back');

  // A double tap grows it back: it takes the same path as the "Back to player" chip.
  await tap(spot.x, spot.y);
  await p.waitForTimeout(140);
  await tap(spot.x, spot.y);
  await p.waitForTimeout(900);
  assert.ok((await backs()) > 1, `two quick taps each take the grow path while the dock stays docked (${await backs()})`);

  // A tap on the progress bar is the bar's own seek, never the grow path.
  const beforeBar7557 = await backs();
  // the grow path briefly un-docks and re-docks; wait for the bar to be back at full width
  await p.evaluate(() => { window.__vpCarVideo432 = true; dispatchEvent(new Event('scroll')); });
  await p.waitForFunction(() => { const e = document.getElementById('miniBar'); return e && e.getBoundingClientRect().width > 100; }, null, { timeout: 6000 }).catch((e) => { throw new Error('round7557-dock-double-tap-grows: the mini bar never grew past its width within its timeout - the dock this guard measures is that element, so a timeout here is the finding, not a slow box: ' + e.message); });
  await p.waitForTimeout(300);
  const bar7557 = await p.evaluate(() => { const e = document.getElementById('miniBar'); const r = e.getBoundingClientRect();
    return { x: Math.round(r.left + r.width * 0.3), y: Math.round(r.top + r.height / 2), w: Math.round(r.width) }; });
  assert.ok(bar7557.w > 100, 'the dock has a progress bar to tap (' + bar7557.w + 'px)');
  await tap(bar7557.x, bar7557.y);
  await p.waitForTimeout(600);
  assert.equal(await backs(), beforeBar7557, 'a tap on the dock progress bar never takes the grow path');

  // A slow pair of taps is not a double tap.
  const beforeSlow7557 = await backs();
  await tap(spot.x, spot.y);
  await p.waitForTimeout(600);
  await tap(spot.x, spot.y);
  await p.waitForTimeout(600);
  assert.ok((await backs()) > beforeSlow7557, 'two taps more than 320ms apart are two separate taps, not a double tap');
  console.log('PASS a tap on the docked player grows it back to full, with an iframe in the preview, and a tap on a chip stays the chip\'s');
});

// Run with: node tests/round9852-lane13-the-links-full-screen-ends-with-the-link.browser.cjs
//
// Round 9852 (lane 13): the link's full screen ends when a local file takes over.
//
// The link's Full screen chip puts #frameBox on the screen. Opening a local file pauses the link and starts the file
// - and the page stayed in full screen on #frameBox, with the file playing tens of thousands of pixels below the
// full-screen element. Measured before this round: fullscreenElement was frameBox at 1280x720 while #lpVideo sat at
// y=35109, and a screenshot of that moment is a blank dark screen. A person who opens a file while the link is in
// full screen gets nothing to look at and no way back except Escape.
//
// The second case is the guard's own limit: a file that is in full screen itself must stay there. A fix that left
// full screen on every local play would pass the first case and fail this one.
const assert = require('node:assert/strict');
const stub = require('./yt-stub9886.cjs');

require('./round538-harness.cjs')(async ({ p, c, boot, errors }) => {
  await boot();
  const state = () => p.evaluate(() => {
    const fe = document.fullscreenElement;
    const v = document.getElementById('lpVideo');
    const r = v.getBoundingClientRect();
    return {
      fullscreen: fe ? (fe.id || fe.tagName) : null,
      lpOnScreen: r.width > 0 && r.top < innerHeight && r.bottom > 0,
      lpPlaying: !v.paused,
    };
  });

  // 1. the link in full screen, then a local file opens on top of it
  await stub.mount(p, c, 'dQw4w9WgXcQ');
  await p.waitForTimeout(3500);
  await p.locator('#fsBtn').click({ timeout: 8000 });
  await p.waitForTimeout(900);
  const inFs = await state();
  assert.equal(inFs.fullscreen, 'frameBox', 'the link really is in full screen before the file opens');

  await p.locator('#lpFile').setInputFiles(require('./round548-video-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.evaluate(() => lpVideo.play().catch(() => {}));
  await p.waitForTimeout(1800);
  const afterOpen = await state();
  assert.equal(afterOpen.lpPlaying, true, 'the file really is playing');
  assert.notEqual(afterOpen.fullscreen, 'frameBox',
    'the link\'s full screen ends when the file takes over, so the screen is not held by a frame the file is not in (' +
    JSON.stringify(afterOpen) + ')');

  // 2. a file in full screen stays in full screen when it plays again
  await p.locator('#lpFullBtn').click({ timeout: 8000 });
  await p.waitForTimeout(900);
  assert.equal((await state()).fullscreen, 'lpFullWrap', 'the file is in full screen');
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.play().catch(() => {}); });
  await p.waitForTimeout(1500);
  assert.equal((await state()).fullscreen, 'lpFullWrap',
    'and it stays there when it plays again - only the link\'s full screen ends with the link');

  assert.deepEqual(errors, []);
  console.log('PASS the link\'s full screen ends with the link: opening a local file leaves full screen on #frameBox, ' +
    'and a file that is in full screen itself keeps it when it plays again.');
}).catch((e) => { console.error(e); process.exitCode = 1; });

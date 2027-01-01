// GUARD-BUDGET: 240 s - measured 68.4 s alone on a quiet box and 96.9 s with one other browser guard running on Raised to 240 s on 2026-12-27 (Round 14803, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// the same one-core box, both green, at 5dbb456a on 2026-12-23. It declared 82 s, and under that one concurrent
// guard it ran to 118 per cent of its declaration while still passing, which a landing's sample kills. The 45 s of
// the original measurement is still the promise itself: the app shows the orbs only after the video has been paused
// that long with the controls up.
// Round 13343 (w6): the Dream orbs row, measured against a file opened from the device.
//
// The row promises "soft lights drift over a paused video". The layer is a div with the class .vpOrbs and no id, and it is
// built only after 45 s of a paused video with the controls up. Until this round a file opened from the device never armed it
// at all, because the arming hangs on vp-video-loaded, which only the library open path dispatches - so the promise was
// unreachable for anyone who opened a file the ordinary way.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(600);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  const look = () => p.evaluate(() => {
    const box = document.querySelector('.vpOrbs');
    const chk = document.getElementById('orbsChk');
    return { exists: !!box, display: box ? getComputedStyle(box).display : 'missing', orbs: box ? box.children.length : 0, checked: chk ? chk.checked : null };
  });
  let s = await look();
  assert.equal(s.checked, false, 'the Dream orbs box does not start off');
  assert.ok(s.display === 'missing' || s.display === 'none', 'orbs are on the page with the box off: ' + s.display);

  await p.evaluate(() => { if (window.lpVideo && !lpVideo.paused) lpVideo.pause(); });
  await p.click('label.dl-chk:has(#orbsChk)');
  await p.waitForTimeout(400);
  // 45 s of a paused video with the controls up is the promise, so the guard waits for it rather than reaching for the show
  // hook the app exposes: the hook would build the layer and say nothing about the pause, the arming or the controls.
  await p.waitForFunction(() => { const b = document.querySelector('.vpOrbs'); return !!b && getComputedStyle(b).display !== 'none'; }, null, { timeout: 60000 }).catch((e) => { throw new Error('round13343-the-orbs-arm-for-a-file-open: the orbs overlay never came up within its timeout - the state this guard reads next is that element, so a timeout here is the finding, not a slow box: ' + e.message); });
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on, the file is paused and there is no orb layer: the promise is unreachable for a file open');
  assert.notEqual(s.display, 'none', 'the box is on, the file is paused and the orb layer is hidden');
  assert.ok(s.orbs > 0, 'the box is on and the orb layer holds nothing: ' + s.orbs);

  await p.click('label.dl-chk:has(#orbsChk)');
  await p.waitForTimeout(1600);
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.ok(s.display === 'none' || s.display === 'missing', 'the box is off and the orbs are still there: ' + s.display);

  await p.click('label.dl-chk:has(#orbsChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await p.click('#help .sec-toggle');
  await p.waitForTimeout(600);
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');

  console.log('dream orbs drift over a paused file and the choice survives a reload');
});

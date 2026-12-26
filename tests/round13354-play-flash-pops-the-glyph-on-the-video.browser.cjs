// GUARD-BUDGET: 90 s - measured 25 s alone on 2026-12-22, and it waits for the fixture and two presses of play. Raised to 90 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// Failing-first: with the flash made a no-op the guard stops at "the chip is on and starting the video did not flash".
// Round 13354 (w6): the Play flash chip, measured rather than assumed., measured rather than assumed.
//
// The chip promises a flash on the video each time it starts or pauses. The flash is the #vpPlayFlash element: the app writes
// the play or pause glyph into it and re-runs its pop animation whenever the page's vp-playing class changes. The guard presses
// play with the chip off and asserts no pop, then with it on and asserts the glyph and the pop - the thing a person sees, not a
// stored key.
const assert = require('node:assert/strict');
const video = require('./round548-video-fixture.cjs');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(video());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2, null, { timeout: 60000 });
  await p.waitForTimeout(700);
  const look = () => p.evaluate(() => {
    const el = document.getElementById('vpPlayFlash');
    const btn = document.getElementById('playFlashBtn');
    return { exists: !!el, text: el ? el.textContent : '', pop: el ? el.classList.contains('pop') : false, pressed: btn ? btn.getAttribute('aria-pressed') : null };
  });
  const pressPlay = async () => {
    await p.evaluate(() => document.getElementById('playBtn').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(800);
    const at = await p.evaluate(() => { const b = document.getElementById('playBtn'); const r = b.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, inside: r.top >= 0 && r.bottom <= window.innerHeight }; });
    assert.ok(at.inside, 'the play button never came into the viewport');
    await p.mouse.click(at.x, at.y);
    await p.waitForTimeout(350);
  };
  let s = await look();
  assert.equal(s.exists, true, 'the flash element is not on the page at all');
  assert.equal(s.pressed, 'false', 'the Play flash chip does not start off');
  await pressPlay();
  s = await look();
  assert.equal(s.pop, false, 'the chip is off and the play still flashed: ' + JSON.stringify(s.text));

  await p.evaluate(() => { const b = document.getElementById('playFlashBtn'); b.scrollIntoView({ block: 'center' }); });
  await p.waitForTimeout(400);
  await p.click('#playFlashBtn');
  await p.waitForTimeout(300);
  assert.equal((await look()).pressed, 'true', 'the chip did not turn on');
  await pressPlay();
  s = await look();
  assert.equal(s.pop, true, 'the chip is on and starting the video did not flash');
  assert.ok(s.text === '\u25B6' || s.text === '\u23F8', 'the flash does not carry the play or pause glyph: ' + JSON.stringify(s.text));
  console.log('play flash pops the play glyph on the video, and nothing with the chip off');
});

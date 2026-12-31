// GUARD-BUDGET: 140 s - measured 40 s alone on 2026-12-22, and it waits for the fixture, three presses inside the card's Raised to 140 s on 2026-12-27 (Round 14791, worker 8): the pool factor measured on one box is 3.3x at three browser guards and 7.9x at six (round8751: 16 s alone, 53 s three-way, 127 s six-way), so a budget under that multiple of a guard's own solo time fails in any pool.
// 2.6 s window, a scroll settle before each, and one reload. Failing-first: with tcShow returning at once the guard stops at
// 'the box is on and the video started with no title card on the frame'.
// Round 13334 (w6): the Title card checkbox, measured rather than assumed.
//
// The row promises the video's own name sweeping over the frame when it starts, nothing when the box is off, and that the
// choice survives a reload. The setting is off by default and no test in the tree names it.
//
// The settings rows live in a section that is collapsed and sits far down the page, so every press of the player is
// preceded by a scroll back to the top: a person does the same, and a click that has to scroll 37,000 px itself is not a
// press the page ever sees.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, openSource }) => {
  await boot();
  await openSource();
  await p.waitForTimeout(400);
  const look = () => p.evaluate(() => {
    const card = document.querySelector('.vpTCard');
    const chk = document.getElementById('titleChk');
    const title = document.getElementById('infoTitle');
    return {
      exists: !!card,
      display: card ? getComputedStyle(card).display : 'missing',
      shown: card ? ((card.querySelector('.tc-title') || {}).textContent || '') : '',
      checked: chk ? chk.checked : null,
      name: title ? (title.textContent || '').trim() : '',
      paused: window.lpVideo ? lpVideo.paused : null,
    };
  });
  // The player sits about 1,750 px down the page, so a person scrolls to it before pressing play.
  // The player sits about 1,750 px down the page and the settings section far below it, so a person scrolls to the player
  // before pressing play. The press itself is a real mouse press at the button's centre, measured after the scroll has
  // settled: this page never stops animating, so playwright's actionability wait for a stable box does not settle and
  // page.click times out on a button that is visible and hit-testable (elementFromPoint at its centre returns the button).
  const pressPlay = async () => {
    await p.evaluate(() => document.getElementById('playBtn').scrollIntoView({ block: 'center' }));
    await p.waitForTimeout(900);
    const at = await p.evaluate(() => {
      const b = document.getElementById('playBtn'); const r = b.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2, inside: r.top >= 0 && r.bottom <= window.innerHeight };
    });
    assert.ok(at.inside, 'the play button never came into the viewport, so the press is not a press a person could make');
    await p.evaluate(() => { if (window.lpVideo && !lpVideo.paused) lpVideo.pause(); });
    await p.mouse.click(at.x, at.y);
    await p.waitForTimeout(450);
  };
  const openSettings = async () => { await p.click('#help .sec-toggle'); await p.waitForTimeout(600); };

  let s = await look();
  assert.ok(s.name.length > 0, 'the fixture opened with no title for the card to show');
  await openSettings();
  s = await look();
  assert.equal(s.checked, false, 'the Title card box does not start off');

  await pressPlay();
  s = await look();
  assert.ok(s.display === 'none' || s.display === 'missing', 'the box is off and the title card still swept the frame: ' + s.display);

  await p.click('label.dl-chk:has(#titleChk)');
  await p.waitForTimeout(300);
  await pressPlay();
  s = await look();
  assert.equal(s.checked, true, 'the box did not turn on');
  assert.equal(s.exists, true, 'the box is on and the video started with no title card on the frame');
  assert.notEqual(s.display, 'none', 'the box is on and the title card is hidden');
  assert.equal(s.shown, s.name, 'the title card does not carry the video\'s own name: ' + JSON.stringify(s.shown));

  await p.click('label.dl-chk:has(#titleChk)');
  await p.waitForTimeout(300);
  await pressPlay();
  s = await look();
  assert.equal(s.checked, false, 'the box did not turn off');
  assert.ok(s.display === 'none' || s.display === 'missing', 'the box is off and the title card still sweeps the frame: ' + s.display);

  await p.click('label.dl-chk:has(#titleChk)');
  await p.waitForTimeout(300);
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForTimeout(1200);
  await openSettings();
  s = await look();
  assert.equal(s.checked, true, 'the box did not survive the reload');

  console.log("13334: the title card sweeps the video's own name over the frame and the choice survives a reload");
});

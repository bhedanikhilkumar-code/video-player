// Round 9017 (switch announce): one move of the highlight is heard once, not twice.
//
// With "Announce choices to a screen reader" ticked, every move was spoken twice: the focused Choose
// button's own name changed to "Choose: Back 10 seconds", and the scan's timer wrote the same action
// name into the live region. The card tells the person to keep focus on that large button, so the
// button's name is the channel that always fires; the live region repeating it turned each move into a
// double announcement for exactly the person the card exists for.
//
// The live region keeps the one thing the button's name cannot say - that a press landed, "Action
// chosen: ..." - and the scan no longer writes the action name there on every move.
const assert = require('node:assert/strict');

const live = (p) => p.evaluate(() => document.getElementById('switchLive431').textContent.trim());
const chooseText = (p) => p.evaluate(() => document.getElementById('switchChoose431').textContent.trim());
const current = (p) => p.evaluate(() => [...document.querySelectorAll('.switch-cell431')]
  .findIndex((c) => c.getAttribute('aria-current') === 'true'));

require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await boot();
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => window.lpVideo && lpVideo.readyState >= 2);
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); v.pause(); v.currentTime = 1; });
  await p.locator('#switchCard431 > summary').click();
  await p.waitForTimeout(300);
  assert.equal(await p.evaluate(() => document.getElementById('switchSpeak431').checked), true,
    'the announce box starts ticked');

  await p.locator('#switchStart431').click();
  await p.waitForTimeout(2400);                     // one move on the 2s interval

  const movedTo = await current(p);
  assert.ok(movedTo > 0, 'the highlight moved at least once (' + movedTo + ')');
  const onButton = await chooseText(p);
  assert.match(onButton, /^Choose: /, 'the focused button still names the action (' + onButton + ')');
  assert.equal(await live(p), '',
    'the live region does not repeat the action the focused button already names');

  // The confirmation of a press is the one thing the button name cannot say, and it survives.
  await p.keyboard.press('Space');
  await p.waitForTimeout(300);
  assert.match(await live(p), /Action chosen/,
    'a press is still announced (' + (await live(p)) + ')');

  assert.deepEqual(errors, []);
  console.log('PASS one move is heard once');
}).catch((e) => { console.error(e); process.exitCode = 1; });

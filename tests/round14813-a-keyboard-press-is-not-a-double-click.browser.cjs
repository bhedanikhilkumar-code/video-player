// GUARD-BUDGET: 70 s - one boot, one library paint, a keyboard removal and a pointer double-press; measured 30 s on this box 2026-12-27
// Round 14813 (lane w17): a keyboard press is never the second press of a double-click.
//
// Measured on main: round 14450 arms every list row's Remove for 900 ms after a removal and releases the arm only on a
// pointermove. With three rows in Watch later: Enter on "Remove: Later one" removed it; Enter on "Remove: Later two"
// 120 ms later removed nothing and said nothing, because no pointer had moved. A keyboard user has no pointer to move -
// the row they Tab to is a deliberate choice - so their press must not be swallowed.
const assert = require('node:assert/strict');
require('./local-fixture.cjs')();
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await p.evaluate(() => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], later: [
      { id: 'w17l0000001', title: 'Later one' },
      { id: 'w17l0000002', title: 'Later two' },
      { id: 'w17l0000003', title: 'Later three' },
      { id: 'w17l0000004', title: 'Later four' },
      { id: 'w17l0000005', title: 'Later five' }], favs: [], hist: [] }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(1200);
  await p.evaluate(() => { const b = Array.from(document.querySelectorAll('button,a,[role=tab]')).find(x => /^Library$/i.test((x.textContent || '').trim())); if (b) b.click(); });
  await p.waitForTimeout(900);
  const rows = () => p.evaluate(() => (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map(x => x.title));
  const focusChip = (label) => p.evaluate((label) => {
    const body = document.getElementById('library-body');
    const b = Array.from(body.querySelectorAll('button')).find(x => (x.getAttribute('aria-label') || '') === label);
    if (!b) return false;
    b.focus();
    return document.activeElement === b;
  }, label);
  const start = await rows();
  console.log('rows: ' + JSON.stringify(start));
  assert.deepEqual(start, ['Later one', 'Later two', 'Later three', 'Later four', 'Later five'], 'the five rows were not there to start with: ' + JSON.stringify(start));

  assert.ok(await focusChip('Remove: Later one'), 'could not focus the first row Remove');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(120);
  const afterOne = await rows();
  console.log('after the first keyboard removal: ' + JSON.stringify(afterOne));
  assert.deepEqual(afterOne, ['Later two', 'Later three', 'Later four', 'Later five'], 'the first keyboard removal did not take its row: ' + JSON.stringify(afterOne));

  assert.ok(await focusChip('Remove: Later two'), 'could not focus the second row Remove');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  const afterTwo = await rows();
  console.log('after the second keyboard removal inside 900 ms: ' + JSON.stringify(afterTwo));
  assert.deepEqual(afterTwo, ['Later three', 'Later four', 'Later five'], 'the second keyboard removal was swallowed with no word: ' + JSON.stringify(afterTwo));

  // a pointer press straight after a keyboard removal still follows the pointer's own arm: no movement, no second row
  // a pointer press straight after a keyboard removal still follows the pointer's own arm. The pointer is already on
  // the chip and does not move, so the press is dispatched where it stands - p.mouse.move would fire a pointermove and
  // release the arm by the app's own rule.
  const mixed = await p.evaluate(() => {
    const body = document.getElementById('library-body');
    const b = Array.from(body.querySelectorAll('button')).find(x => (x.getAttribute('aria-label') || '') === 'Remove: Later three');
    if (!b) return 'no chip';
    b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    b.click();
    return 'pressed';
  });
  assert.equal(mixed, 'pressed', 'could not press the next row Remove with the pointer: ' + mixed);
  await p.waitForTimeout(300);
  const afterMixed = await rows();
  console.log('after a pointer press right after the keyboard removals: ' + JSON.stringify(afterMixed));
  assert.deepEqual(afterMixed, ['Later three', 'Later four', 'Later five'], 'a pointer press right after a keyboard removal was not held by the pointer arm: ' + JSON.stringify(afterMixed));

  // the finger is still guarded: two pointer presses in the same place inside the window take only one row
  const box = await p.evaluate(() => {
    const body = document.getElementById('library-body');
    const b = Array.from(body.querySelectorAll('button')).find(x => (x.getAttribute('aria-label') || '') === 'Remove: Later three');
    if (!b) return null;
    const r = b.getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  assert.ok(box, 'could not find the pointer target for the double press');
  // the pointer goes to the chip once and then presses twice without moving - a real double-click
  await p.mouse.move(box.x, box.y);
  await p.mouse.down(); await p.mouse.up();
  await p.waitForTimeout(80);
  await p.mouse.down(); await p.mouse.up();
  await p.waitForTimeout(600);
  const afterDouble = await rows();
  console.log('after two pointer presses in the same place: ' + JSON.stringify(afterDouble));
  assert.deepEqual(afterDouble, ['Later four', 'Later five'], 'a second press without moving took a second row: ' + JSON.stringify(afterDouble));
  console.log('PASS: a keyboard press is honoured, and the pointer arm still holds a finger that did not move.');
});

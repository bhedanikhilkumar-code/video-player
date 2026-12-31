// Run: node tests/roundROUNDNNN-w17-the-queue-edge-reads-the-row-title.browser.cjs
// Round ROUNDNNN (lane w17): the queue-edge guard reads the row's title, not the pill inside it.
// round13007 went red on main and the app is right: the row that plays next now carries an aria-hidden "Next" pill inside its open
// button, so the button's textContent reads "OneNext" and the guard's order read "TwoNext, One, Three" for a queue it had moved
// correctly. The order is read from the title span now; every assertion and the keyboard walk are unchanged.
//
// GUARD-BUDGET: 120 s - measured 120 s on this box: one boot, a walk to the top, a walk to the bottom and the reads between.
// Round 13007 (w19): walking a queue row to the top or the bottom with the keyboard keeps focus on that row's other move chip.
//
// The queue's rows carry a Move up and a Move down chip, and round 11103 restores focus to the row that was moved. But when
// a row reaches the top its Move up chip is disabled, so the restore found the control and refused to focus it - and the
// person landed on the page body one press after the row arrived where they were sending it. The same happens at the
// bottom. The other move chip in that row is still enabled, and it is where they want to be.
const assert = require('node:assert');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  const seed = () => {
    localStorage.clear();
    localStorage.setItem('vp-tour.v1', '1');
    localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true }));
    localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [{ id: 'qedge000001', title: 'One' }, { id: 'qedge000002', title: 'Two' }, { id: 'qedge000003', title: 'Three' }], favs: [], later: [], hist: [] }));
  };
  const state = () => p.evaluate(() => {
    const a = document.activeElement;
    /* Round ROUNDNNN (lane w17): the row that plays next carries an aria-hidden "Next" pill inside its open button, so the
       button's textContent reads "OneNext" - the order is read from the title span instead. */
    return { order: [...document.querySelectorAll('#queueList .lib-open')].map((b) => ((b.querySelector('span[dir="auto"]') || b).textContent || '').trim()), tag: a ? a.tagName : 'none', label: a ? (a.getAttribute('aria-label') || a.textContent || '').slice(0, 26) : '', disabled: a ? !!a.disabled : null };
  });
  const pressOn = async (rowIndex, label) => {
    const chip = await p.$(`#queueList .lib-item:nth-child(${rowIndex}) button[aria-label^="${label}"]`);
    assert.ok(chip, 'the row carries a ' + label + ' chip');
    await chip.focus();
    await p.keyboard.press('Enter');
    await p.waitForTimeout(500);
  };

  // to the top: the pressed Move up is disabled once the row arrives, so the row's Move down takes the focus
  await p.evaluate(seed);
  await boot();
  await p.waitForTimeout(600);
  await pressOn(2, 'Move up');
  const top = await state();
  assert.deepEqual(top.order, ['Two', 'One', 'Three'], 'the row walked to the top: ' + JSON.stringify(top));
  assert.match(top.label, /Move down/, 'focus lands on that row\'s Move down chip once its Move up is disabled, not on the body: ' + JSON.stringify(top));
  assert.equal(top.disabled, false, 'and the chip it lands on is one the person can press: ' + JSON.stringify(top));

  // to the bottom: the mirror case
  await p.evaluate(seed);
  await p.reload({ waitUntil: 'load' });
  await p.waitForTimeout(1200);
  await pressOn(2, 'Move down');
  const bottom = await state();
  assert.deepEqual(bottom.order, ['One', 'Three', 'Two'], 'the row walked to the bottom: ' + JSON.stringify(bottom));
  assert.match(bottom.label, /Move up/, 'focus lands on that row\'s Move up chip once its Move down is disabled, not on the body: ' + JSON.stringify(bottom));
  assert.equal(bottom.disabled, false, 'and that chip is one the person can press: ' + JSON.stringify(bottom));
  console.log('PASS walking a queue row to an edge keeps focus on that row\'s other move chip');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

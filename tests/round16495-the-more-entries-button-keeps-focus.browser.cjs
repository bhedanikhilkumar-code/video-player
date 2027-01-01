// GUARD-BUDGET: 120 s - one boot at a phone width, ten seeded stores, a reload, one Tab walk, two Enters; measured ~35 s
// Run: node tests/round16495-the-more-entries-button-keeps-focus.browser.cjs
// Round 16495 (w30): the storage card's "Show N more entries" line is a control, and paint298s() rebuilds the whole list
// when it is pressed - so the pressed button is a new element and focus falls to the body. Measured at 390x844 with ten
// stores: Tab to "Show 6 more entries", Enter, the list opens and focus is on BODY; the same on the way back.
//
// The guard holds the claim: the button that opens and closes the rest of the list keeps focus both ways.
const assert = require('node:assert/strict');

process.chdir(__dirname + '/..');
require('./round538-harness.cjs')(async ({ p }) => {
  await p.setViewportSize({ width: 390, height: 844 });
  await p.waitForTimeout(800);
  const where = () => p.evaluate(() => {
    const a = document.activeElement, b = document.getElementById('storageAll298');
    return { id: a ? (a.id || '') : '', tag: a ? a.tagName : '', expanded: b ? b.getAttribute('aria-expanded') : 'gone' };
  });

  await p.evaluate(() => {
    for (let i = 0; i < 10; i++) localStorage.setItem('vp-w30seed' + i + '.v1', 'x'.repeat(300 + i * 40));
  });
  await p.reload({ waitUntil: 'domcontentloaded' });
  await p.waitForFunction(() => !!document.getElementById('storageSum298'), null, { timeout: 60000 });
  await p.waitForTimeout(1200);

  await p.locator('#storageSum298').click();
  await p.waitForTimeout(500);
  assert.ok(await p.evaluate(() => !!document.getElementById('storageAll298')), 'ten stores make the card offer the rest of the list');

  await p.locator('#storageSum298').focus();
  let on = false;
  for (let i = 0; i < 25; i++) {
    await p.keyboard.press('Tab');
    await p.waitForTimeout(90);
    if ((await where()).id === 'storageAll298') { on = true; break; }
  }
  assert.ok(on, 'Tab reaches the "Show N more entries" button');

  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const opened = await where();
  assert.equal(opened.expanded, 'true', 'the press opens the rest of the list');
  assert.equal(opened.id, 'storageAll298', 'the button that opened the list keeps focus; focus was on ' + JSON.stringify(opened));

  await p.keyboard.press('Enter');
  await p.waitForTimeout(600);
  const closed = await where();
  assert.equal(closed.expanded, 'false', 'the second press closes it again');
  assert.equal(closed.id, 'storageAll298', 'the button keeps focus on the way back; focus was on ' + JSON.stringify(closed));

  console.log('PASS round16495: "Show N more entries" opens and closes the rest of the list and keeps focus both ways');
});

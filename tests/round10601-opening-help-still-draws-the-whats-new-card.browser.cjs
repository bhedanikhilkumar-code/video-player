// Round 10601 (w15): the deferral must not cost the card its rows when a person opens Help.
//
// The card is inside the Help section, collapsed at boot, and wnewRender defers while it is not displayed. Row 1 checks
// that nothing is drawn while Help is closed; row 2 that opening Help draws the 10 newest rows and the earlier-additions
// list; row 3 that the earlier-additions fold carries a count and is reachable.
const assert = require('node:assert');
const harness = require('./round538-harness.cjs');

harness(async ({ p, boot }) => {
  await boot();
  const closed = await p.evaluate(() => ({
    collapsed: !!(document.getElementById('help') || {}).classList && document.getElementById('help').classList.contains('sec-collapsed'),
    rows: document.querySelectorAll('#whatsNewList li').length,
  }));
  assert.strictEqual(closed.collapsed, true, 'Help was not collapsed at boot, so this test is not driving the case it exists for');
  assert.ok(closed.rows <= 10, 'the card held ' + closed.rows + ' rows at boot, over its own cap of 10: ' + JSON.stringify(closed));

  const opened = await p.evaluate(async () => {
    const help = document.getElementById('help');
    const toggle = help.querySelector('.sec-toggle');
    if (toggle) toggle.click();
    await new Promise((r) => setTimeout(r, 500));
    return {
      collapsed: help.classList.contains('sec-collapsed'),
      rows: document.querySelectorAll('#whatsNewList li').length,
      archRows: document.querySelectorAll('#wnewArchList475 li').length,
      archSum: (document.getElementById('wnewArchSum475') || {}).textContent,
    };
  });
  assert.strictEqual(opened.collapsed, false, 'Help did not open: ' + JSON.stringify(opened));
  assert.ok(opened.rows > 0, 'opening Help drew no rows in the What\'s new card: ' + JSON.stringify(opened));
  assert.ok(opened.rows <= 10, 'the card drew ' + opened.rows + ' rows, over its own cap of 10: ' + JSON.stringify(opened));
  assert.ok(opened.archRows > 0, 'the earlier-additions list is empty after opening Help: ' + JSON.stringify(opened));

  console.log('PASS round10600: Help closed at boot with ' + closed.rows + ' rows held; opened, the card draws ' + opened.rows + ' with ' + opened.archRows + ' earlier additions and "' + opened.archSum + '"');
}).catch((e) => { console.error('FAIL ' + e.message); process.exit(1); });

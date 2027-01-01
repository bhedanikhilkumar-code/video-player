// Run with: node tests/round12459-the-watch-later-matches-undo-leaves-other-tabs-alone.browser.cjs
//
// Round 12459 (lane 11, search and filtering). A pin, test-only. "🕒 Watch later matches" saves every video matching the
// search to Watch later and offers one Undo, and that Undo still writes a snapshot of the whole list:
//
//   function () { lib.later = snap358; saveLib(); renderLib(); }
//
// Read on its own that is the shape rounds 9975-9978 repaired for the queue add and 11299 for the moments Undo, where an undo
// wrote back the list as it was and threw away whatever another tab had done in between. It is not a defect here, and this
// test is what says so: saveLib() merges the rows it finds in the store into the list it is writing, so a snapshot write does
// not clobber another tab's rows.
//
// What this guard stands on, said plainly so the next lane reads a passing test and knows what it is standing on: the Undo is
// safe only because saveLib merges on save. If that merge is ever removed, this file goes red - which is the point of it. The
// comment is the explanation; the test is the alarm.
//
// Driven through the app: the search is typed, the chip is clicked, a second tab is simulated by writing the store the way
// another tab would, and the Undo is pressed.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [], hist: [],
      favs: [{ id: 'fffffffffff', title: 'Match Me Video' }],
      later: [{ id: 'laterrow001', title: 'Keep One' }]
    }));
  });
  await p.reload({ waitUntil: 'load' });
  await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
  await p.waitForTimeout(900);

  const storedLater = () => p.evaluate(() => {
    try { return (JSON.parse(localStorage.getItem('vp-library.v1') || '{}').later || []).map((x) => x.id); } catch (e) { return null; }
  });

  await p.locator('#libSearch').fill('Match Me');
  await p.waitForTimeout(700);
  await p.click('#libLaterMatchBtn');
  await p.waitForTimeout(1500);
  const afterAdd = await storedLater();
  assert.ok(afterAdd.indexOf('fffffffffff') >= 0, 'the chip saved the matching video to Watch later: ' + JSON.stringify(afterAdd));

  // Another tab adds a row of its own while this one still shows the Undo.
  await p.evaluate(() => {
    const lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    lib.later = lib.later || [];
    lib.later.push({ id: 'othertab003', title: 'Other Tab Row' });
    localStorage.setItem('vp-library.v1', JSON.stringify(lib));
  });

  const undo = p.locator('#vpToast .vp-undo').first();
  assert.ok(await undo.count(), 'the Undo is on the note');
  await undo.click();
  await p.waitForTimeout(1500);

  const afterUndo = await storedLater();
  assert.ok(afterUndo.indexOf('fffffffffff') < 0, 'the Undo takes the video this chip added back out: ' + JSON.stringify(afterUndo));
  assert.ok(afterUndo.indexOf('othertab003') >= 0,
    'and leaves the row another tab saved where it is: ' + JSON.stringify(afterUndo));
  assert.ok(afterUndo.indexOf('laterrow001') >= 0, 'and the row that was there before it: ' + JSON.stringify(afterUndo));

  assert.deepEqual(errors, []);
  console.log('round12459: the Watch later matches Undo takes out what it added and leaves another tab\'s rows alone');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

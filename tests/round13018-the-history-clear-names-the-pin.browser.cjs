// Round 13018 (w2): the history's Clear watched names the pin, not an empty list.
//
// Every tidy-up chip in Recently watched that skips a kept (pinned) row says so when the pin is all that is in the way:
// Clear history answers "Every row in history is pinned - unpin one first.", Remove older answers "Every old row is pinned -
// unpin one first.", Clear this day answers "That day only has kept rows - unpin them first." and Remove quick opens
// answers "The quick opens are all pinned - unpin them first." Clear watched is the one that does not: it keeps the pinned
// finished rows, counts only the unpinned ones, and on a count of zero says "No finished videos in history." while the
// finished rows sit in the list, both kept.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const seed = async (hist) => {
    await p.evaluate(({ h }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], later: [], hist: h }));
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
    }, { h: hist });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(250);
  };

  const press = async (sel) => {
    await p.evaluate(() => {
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      var t = document.getElementById('vpToast'); if (t) t.textContent = '';
      window.__notes13018 = [];
      var grab = function () {
        var el = document.getElementById('vpToast');
        var x = el ? el.textContent : '';
        if (x && window.__notes13018.indexOf(x) < 0) window.__notes13018.push(x);
      };
      new MutationObserver(grab).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.locator(sel).click();
    await p.waitForTimeout(700);
    return p.evaluate(() => ({
      line: (document.getElementById('libError') || {}).textContent || '',
      notes: window.__notes13018 || [],
    }));
  };

  const histNow = () => p.evaluate(() => {
    var lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.hist || []).map(function (x) { return { id: x.id, keep: x.keep320 === true }; });
  });

  await seed([{ id: 'aaaaaaaaaaa', title: 'One', done: true, keep320: true, ts: Date.now() },
              { id: 'bbbbbbbbbbb', title: 'Two', done: true, keep320: true, ts: Date.now() - 1000 }]);
  const a = await press('#histDoneBtn');
  assert.notEqual(a.line, 'No finished videos in history.',
    'the chip does not say there is no finished video while two finished rows sit in the list: ' + JSON.stringify(a));
  assert.equal(a.line, 'Every finished row is pinned - unpin one first.',
    'it names the pin, in the words its sibling chips already use: ' + JSON.stringify(a));
  const ah = await histNow();
  assert.equal(ah.length, 2, 'and both kept rows are still there: ' + JSON.stringify(ah));

  await seed([{ id: 'ccccccccccc', title: 'Three', done: true, ts: Date.now() },
              { id: 'ddddddddddd', title: 'Four', done: true, keep320: true, ts: Date.now() - 1000 }]);
  const b = await press('#histDoneBtn');
  assert.ok(b.notes.some(function (x) { return /1 finished video removed from history/.test(x); }),
    'an unkept finished row is still removed and counted: ' + JSON.stringify(b));
  const bh = await histNow();
  assert.deepEqual(bh, [{ id: 'ddddddddddd', keep: true }],
    'and only the kept row is left: ' + JSON.stringify(bh));

  await seed([{ id: 'eeeeeeeeeee', title: 'Five', ts: Date.now() }]);
  const c = await press('#histDoneBtn');
  assert.equal(c.line, 'No finished videos in history.',
    'with nothing finished the chip still says exactly that: ' + JSON.stringify(c));

  console.log('PASS the history Clear watched names the pin instead of an empty list');
}).catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

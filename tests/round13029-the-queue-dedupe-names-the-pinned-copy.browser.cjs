// Round 13029 (w2): Remove duplicates names the pinned copy, not an empty list.
//
// The queue's Remove duplicates keeps a pinned copy (round 297's rule: pinned rows survive every clean-up chip) and counts
// only the unpinned copies it took. With two pinned copies of one video in the queue it took nothing, counted 0, and answered
// "No duplicates in the queue." over the two copies on screen. Every other clean-up chip in this card names the pin when the
// pin is the only thing in the way.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();

  const seed = async (queue) => {
    await p.evaluate(({ q }) => {
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: q, favs: [], later: [], hist: [] }));
      var e = document.getElementById('libError'); if (e) e.textContent = '';
    }, { q: queue });
    await p.reload({ waitUntil: 'domcontentloaded' });
    await p.waitForFunction(() => window.__vpMainOk325);
    if (await p.locator('#library').evaluate(e => e.classList.contains('sec-collapsed'))) {
      await p.locator('#library .sec-toggle').click();
    }
    await p.waitForTimeout(200);
  };

  const press = async () => {
    await p.evaluate(() => {
      var e = document.getElementById('libError'); if (e) e.textContent = '';
      window.__notes13029 = [];
      new MutationObserver(function () {
        var el = document.getElementById('vpToast'); var x = el ? el.textContent : '';
        if (x && window.__notes13029.indexOf(x) < 0) window.__notes13029.push(x);
      }).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await p.locator('#dedupeQueueBtn').click();
    await p.waitForTimeout(500);
    return p.evaluate(() => ({
      line: (document.getElementById('libError') || {}).textContent || '',
      notes: window.__notes13029 || [],
    }));
  };

  const queueNow = () => p.evaluate(() => {
    var lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}');
    return (lib.queue || []).map(function (x) { return x.id; });
  });

  const PINNED_DUP = 'The only duplicates are pinned - unpin one first.';

  // A. both copies are locked.
  await seed([{ id: 'aaaaaaaaaaa', title: 'One', pin: true }, { id: 'aaaaaaaaaaa', title: 'One', pin: true }, { id: 'bbbbbbbbbbb', title: 'Two' }]);
  const a = await press();
  assert.notEqual(a.line, 'No duplicates in the queue.',
    'the chip does not say there are no duplicates while two copies of one video sit in the queue: ' + JSON.stringify(a));
  assert.equal(a.line, PINNED_DUP, 'it names the lock instead: ' + JSON.stringify(a));
  const aq = await queueNow();
  assert.deepEqual(aq, ['aaaaaaaaaaa', 'aaaaaaaaaaa', 'bbbbbbbbbbb'], 'and neither locked copy was taken: ' + JSON.stringify(aq));

  // B. control, and the one that matters: round 297's rule still holds - an unpinned copy goes, the locked copy stays.
  await seed([{ id: 'ccccccccccc', title: 'Three', pin: true }, { id: 'ccccccccccc', title: 'Three' }]);
  const b = await press();
  assert.ok(b.notes.some(function (x) { return /1 duplicate removed/.test(x); }),
    'the unpinned copy is still removed and counted: ' + JSON.stringify(b));
  const bq = await queueNow();
  assert.deepEqual(bq, ['ccccccccccc'], 'and the locked copy is the one left: ' + JSON.stringify(bq));

  // C. control: a queue with no duplicate at all still says so.
  await seed([{ id: 'ddddddddddd', title: 'Four' }, { id: 'eeeeeeeeeee', title: 'Five' }]);
  const c = await press();
  assert.equal(c.line, 'No duplicates in the queue.', 'the empty-answer sentence is still the one for a clean queue: ' + JSON.stringify(c));

  console.log('PASS the queue dedupe names the pinned copy instead of an empty list');
}).catch(e => { console.error('FAIL ' + e.message); process.exit(1); });

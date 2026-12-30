// Run: node tests/round7456-pick-later-refused.browser.cjs
// Round 7456: the queue pick bar's Watch later chip toasted "Saved to Watch later." from the rows it
// had just put in memory, whatever saveLib() returned, so a full device heard the picks were saved and
// found Watch later without them at the next open. The success toast now waits for the write; the
// "Watch later is full (50 videos)" failure message is untouched and still fires.
//
// ROUND 8773 REVERSED THE ROW EXPECTATION HERE, ON PURPOSE, and the old count was measuring a placeholder: this list
// keeps one <li> holding "Nothing saved for later yet" when it is empty, so "rows === 2" counted the empty-state line
// as a pick. 7456 wanted the picks to show after a refused write; 8773 makes the list follow the store, so the honest
// assertions are that nothing is stored, no real row is shown, and the note says why.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot, errors }) => {
  await p.evaluate(() => {
    localStorage.setItem('vp-library.v1', JSON.stringify({
      queue: [{ id: 'bbb00000001', title: 'one' }, { id: 'bbb00000002', title: 'two' }],
      later: [], hist: [], favs: []
    }));
  });
  await boot();
  await p.waitForFunction(() => window.__vpMainOk325);
  // the stub has to be installed after the page loads, or the reload drops it
  await p.evaluate(() => {
    const orig = Storage.prototype.setItem;
    Storage.prototype.setItem = function (k, v) { if (k === 'vp-library.v1') throw new Error('QuotaExceededError'); return orig.call(this, k, v); };
  });
  const out = await p.evaluate(async () => {
    const all = document.getElementById('qPickAllBtn');
    const later = document.getElementById('qPickLaterBtn');
    if (!all || !later) return { err: 'the queue pick bar was not found' };
    all.click();
    await new Promise(function (r) { setTimeout(r, 200); });
    later.click();
    const seen = [];
    for (let i = 0; i < 30; i++) {
      const t = (document.getElementById('vpToast') || {}).textContent || '';
      if (t && seen.indexOf(t) < 0) seen.push(t);
      await new Promise(function (r) { setTimeout(r, 50); });
    }
    var lib = {}; try { lib = JSON.parse(localStorage.getItem('vp-library.v1') || '{}'); } catch (e) {}
    var rows = Array.prototype.slice.call(document.querySelectorAll('#laterList li'));
    var real = rows.filter(function (li) { return li.getAttribute('data-vid'); }).length;
    /* Round 7456 (lane w27): the empty list draws two <li>s - the sentence and the "Paste a link" action under it -
       so counting them (rows === 1) called a correct empty state not-empty and turned this guard red on a tip where the
       app was right. What the guard is about is a row for a pick that did not land, so it reads the rows and the
       sentence instead of the count. */
    var emptyLine = document.querySelector('#laterList .lib-empty');
    var emptyText = emptyLine ? (emptyLine.textContent || '').replace(/\s+/g, ' ').trim() : '';
    return { seen: seen, rows: rows.length, real: real, emptyText: emptyText,
             empty: real === 0 && /Nothing saved for later/.test(emptyText), stored: (lib.later || []).length };
  });
  assert.ok(!out.err, out.err);
  assert.equal(out.stored, 0, 'the store took none of the picks: ' + JSON.stringify(out));
  assert.equal(out.real, 0, 'and no row is shown for a pick that did not land: ' + JSON.stringify(out));
  assert.ok(out.empty, 'the list says it is empty rather than showing a pick the device refused: ' + JSON.stringify(out));
  assert.ok(!out.seen.some(function (t) { return /Saved to Watch later/.test(t); }),
    'a refused library write must not claim the picks were saved; saw ' + JSON.stringify(out.seen.slice(0, 3)));
  assert.ok(out.seen.some(function (t) { return /storage is full or blocked/.test(t); }),
    'the storage note must appear: ' + JSON.stringify(out.seen));
  assert.deepEqual(errors, []);
  console.log('PASS a refused pick-later write is not claimed');
}).catch(e => { console.error(e); process.exitCode = 1; });

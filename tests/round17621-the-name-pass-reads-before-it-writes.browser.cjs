// Round 17621 (w13): the Label-in-Name pass read a button's children through getComputedStyle and then wrote its
// aria-label, one button at a time - so the next button's read landed after that write and forced a style recalculation of
// the page (281 of the 503 recalcs in the five seconds after __vpMainOk, 365 ms). It works every label out first and writes
// afterwards now.
// This guard watches one flush and records reads and writes in the order they happen. The write side is patched on
// setAttribute, not watched with a MutationObserver: observer callbacks are delivered as microtasks, so every write would
// arrive after all the reads and the order would read backwards (my first attempt at this guard did exactly that and saw
// "no reads between the writes" on the base).
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);
  const out = await p.evaluate(async () => {
    const seq = [];
    const box = document.createElement('div');
    box.id = 'guard17621box';
    // The words sit in a <span>: a button whose children are plain text never reaches getComputedStyle, so a fixture like
    // that measures nothing (two earlier attempts of mine reported 0 reads for exactly this reason).
    box.innerHTML = '<button aria-label="Save the draft"><span>Save changes</span></button>'
      + '<button aria-label="Store the row"><span>Keep it</span></button>'
      + '<button aria-label="Open the panel"><span>Show panel</span><span class="sr-only">extra words</span></button>';
    const sa = Element.prototype.setAttribute;
    Element.prototype.setAttribute = function (n, v) {
      if (n === 'aria-label' && box.contains(this)) seq.push('w');
      return sa.call(this, n, v);
    };
    const gcs = window.getComputedStyle;
    window.getComputedStyle = function (el, ps) {
      if (el && box.contains(el)) seq.push('r');
      return gcs.call(window, el, ps);
    };
    document.body.appendChild(box);
    await new Promise((r) => setTimeout(r, 800));
    Element.prototype.setAttribute = sa;
    window.getComputedStyle = gcs;
    const firstW = seq.indexOf('w');
    const lastW = seq.lastIndexOf('w');
    const between = firstW < 0 ? -1 : seq.slice(firstW, lastW + 1).filter((x) => x === 'r').length;
    const labels = [].slice.call(box.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'));
    return { writes: seq.filter((x) => x === 'w').length, reads: seq.filter((x) => x === 'r').length, between, labels };
  });
  assert.ok(out.writes > 0, 'the pass renamed the buttons (' + out.writes + ' writes, ' + out.reads + ' reads)');
  assert.equal(out.between, 0, 'no computed-style read lands between the first and the last rename of a flush ('
    + out.between + ' did)');
  assert.deepEqual(out.labels, ['Save changes - Save the draft', 'Keep it - Store the row', 'Show panel - Open the panel'],
    'the names are the ones the pass has always produced (' + JSON.stringify(out.labels) + ')');
  console.log('PASS the flush made ' + out.writes + ' renames and ' + out.reads + ' reads with none between them');
});

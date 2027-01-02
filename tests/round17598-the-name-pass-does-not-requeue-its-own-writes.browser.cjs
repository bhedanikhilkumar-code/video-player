// Round 17598 (w13): the Label-in-Name pass watches aria-label and writes aria-label, so every rename it made came back to
// it 250 ms later as a change worth scanning - a computed-style read per button, forever, once per rename.
// This guard watches one button of its own: the pass renames it, and no second read may land more than 100 ms after that
// rename. Then it changes the name from outside and holds that the pass still picks that up.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, boot }) => {
  await boot();
  await p.waitForTimeout(2500);
  const out = await p.evaluate(async () => {
    const box = document.createElement('div');
    box.id = 'guard17598box';
    // The words sit in a <span>: a button whose children are plain text never reaches getComputedStyle, so a fixture like
    // that measures nothing (two earlier attempts of mine reported 0 reads for exactly this reason).
    box.innerHTML = '<button aria-label="Save the draft"><span>Save changes</span></button>'
      + '<button aria-label="Store the row"><span>Keep it</span></button>';
    document.body.appendChild(box);
    const reads = [];
    const gcs = window.getComputedStyle;
    window.getComputedStyle = function (el, ps) {
      if (el && box.contains(el)) reads.push(performance.now());
      return gcs.call(window, el, ps);
    };
    await new Promise((r) => setTimeout(r, 700));
    const firstWriteAt = reads.length ? reads[0] : 0;
    const afterFirst = reads.filter((t) => t > firstWriteAt + 100).length;
    const renamed = [].slice.call(box.querySelectorAll('button')).map((b) => b.getAttribute('aria-label'));
    // An outside change must still be picked up.
    const b0 = box.querySelector('button');
    b0.setAttribute('aria-label', 'Save the draft');
    await new Promise((r) => setTimeout(r, 700));
    const afterOutside = b0.getAttribute('aria-label');
    window.getComputedStyle = gcs;
    return { reads: reads.length, afterFirst, renamed, afterOutside };
  });
  assert.deepEqual(out.renamed, ['Save changes - Save the draft', 'Keep it - Store the row'],
    'the pass named both buttons (' + JSON.stringify(out.renamed) + ')');
  assert.equal(out.afterFirst, 0, 'the pass does not re-read a button after renaming it ('
    + out.afterFirst + ' late reads of ' + out.reads + ')');
  assert.equal(out.afterOutside, 'Save changes - Save the draft',
    'an aria-label changed from outside is still picked up (' + JSON.stringify(out.afterOutside) + ')');
  console.log('PASS the pass renamed both buttons, made ' + out.afterFirst + ' late reads, and still answered an outside change');
});

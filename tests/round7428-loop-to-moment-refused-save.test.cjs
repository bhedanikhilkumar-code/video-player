// Run: node tests/round7428-loop-to-moment-refused-save.test.cjs
// Round 7428: the fourth moment writer was missed by round 7427. "Loop to moment" pushed the
// loop into the moments list and said "Loop saved as a moment: ..." without looking at what
// marksSave() returned, so on a full device the chip claimed a moment that was never stored.
// This path needs a loaded video with a real duration to drive in a browser, so the check is
// made on the handler source, the way round 525 checks a player path.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = require('./page-source.cjs')();
const start = html.indexOf('var btn = $("abMarkBtn")');
assert.ok(start > 0, 'the Loop to moment chip must exist');
const block = html.slice(start, start + 1400);
assert.ok(block.indexOf('marksSave()') > 0, 'the handler saves through marksSave()');
const save = block.match(/var (\w+) = marksSave\(\)/);
assert.ok(save, 'the handler must keep what marksSave() returned');
assert.match(block, new RegExp('if \\(' + save[1] + ' !== false\\) toast\\(T\\("Loop saved as a moment:"\\)'),
  'the loop-to-moment toast must only fire when the moment was stored');
// Round 12765 (w3-storage): the three writers round 7427 fixed stay guarded - asked as a property, not a count.
// A count of one shape went red when the player chip's writer moved to the early-return form, which guards the
// sentence more strongly than the shape it replaced (it drops the row it pushed and returns before the toast). So
// every site that says "Moment saved" is checked for a verdict on the write, in either of the two shapes:
//   if (ok !== false) toast(...)          - inline, on the same statement
//   if (ok === false) { ...; return; }    - an early return above the toast, in the same handler
const savedSites = [...html.matchAll(/toast\(T\("Moment saved"\)/g)].map((m) => m.index);
assert.ok(savedSites.length >= 3, 'the moment writers are still on the page, saw ' + savedSites.length);
savedSites.forEach((at) => {
  const before = html.slice(Math.max(0, at - 500), at);
  const inline = /if \(\w+ !== false\)\s*$/.test(before.slice(-40));
  const early = /if \(\w+ === false\) \{[\s\S]{0,400}?return;\s*\}\s*[\s\S]{0,200}$/.test(before);
  assert.ok(inline || early, 'every "Moment saved" toast waits for its write, and this one does not: ' +
    html.slice(Math.max(0, at - 120), at + 60).replace(/\s+/g, ' '));
});
assert.match(html, /if \(\w+ !== false\) toast\(T\("Moment saved"\) \+ " \\u00b7 " \+ fmt\(t\)\)/, 'the mini bookmark chip stays guarded');
console.log('round7428 ok: every moment toast is guarded by its write result');

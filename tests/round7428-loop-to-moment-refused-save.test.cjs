// Run: node tests/round7428-loop-to-moment-refused-save.test.cjs
// Round 7428: the fourth moment writer was missed by round 7427. "Loop to moment" pushed the
// loop into the moments list and said "Loop saved as a moment: ..." without looking at what
// marksSave() returned, so on a full device the chip claimed a moment that was never stored.
// This path needs a loaded video with a real duration to drive in a browser, so the check is
// made on the handler source, the way round 525 checks a player path.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
const start = html.indexOf('var btn = $("abMarkBtn")');
assert.ok(start > 0, 'the Loop to moment chip must exist');
const block = html.slice(start, start + 1400);
assert.ok(block.indexOf('marksSave()') > 0, 'the handler saves through marksSave()');
const save = block.match(/var (\w+) = marksSave\(\)/);
assert.ok(save, 'the handler must keep what marksSave() returned');
assert.match(block, new RegExp('if \\(' + save[1] + ' !== false\\) toast\\(T\\("Loop saved as a moment:"\\)'),
  'the loop-to-moment toast must only fire when the moment was stored');
// the three moment writers round 7427 fixed stay guarded
const guarded = html.match(/if \(\w+ !== false\) toast\(T\("Moment saved"\)/g) || [];
assert.equal(guarded.length, 3, 'the player chip, Auto-save moments and the mini bookmark chip stay guarded, saw ' + guarded.length);
assert.match(html, /if \(\w+ !== false\) toast\(T\("Moment saved"\) \+ " \\u00b7 " \+ fmt\(t\)\)/, 'the mini bookmark chip stays guarded');
console.log('round7428 ok: every moment toast is guarded by its write result');

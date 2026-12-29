// Round 8928 (worker 4): the toast has two buttons, so a locator that says "#vpToast button" is ambiguous.
//
// The pixel evidence is tests/round439-often-used.browser.cjs, which drives the real drop-and-undo path and takes about 50 s
// over two loads. The desk runs a landing's test twice (before the commit and on the merged tip), so 100 s of browser plus a
// 22 s gate cannot fit a call - the rule round 8923 wrote. The landing runs this shape check instead, and the browser test is
// run by hand against the merged tip.
//
// What it asserts is the part a landing can break: the page still has both buttons in the toast, the undo one is still the
// chip that carries the visible label, and the test names it by that class rather than by "the first button in the toast".
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const pageSource = require('./page-source.cjs');

const root = path.resolve(__dirname, '..');
const page = pageSource();
const test = fs.readFileSync(path.join(root, 'tests', 'round439-often-used.browser.cjs'), 'utf8');

// The toast is built by the app's script rather than written in the markup, so the page carries its names as strings. Both
// buttons that made the old locator ambiguous are still there: the dismiss control and the undo chip.
assert.match(page, /vpToast/, 'the toast is still built by the page');
assert.match(page, /vp-undo/, 'and the undo chip is still there, which is the button the assertion means');
assert.match(page, /vpToastClose/, 'and the dismiss button, which is what made "the first button" ambiguous');

// The test names the undo chip by its class, and no longer clicks whatever button the toast happens to hold first.
assert.match(test, /#vpToast button\.vp-undo/, 'the undo click names the undo chip: #vpToast button.vp-undo');
assert.ok(!/locator\('#vpToast button'\)/.test(test),
  'and nothing still asks for "#vpToast button" unqualified, which matches both and is refused by strict mode');

console.log('round8928: the toast keeps both buttons, and the test names the undo chip by class');

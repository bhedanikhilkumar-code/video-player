// Round 13944 (w22): every button in the page says what it is.
//
// The page carries 736 <button> elements and 20 of them declared no type. Outside a form that costs nothing today, which is
// why nothing caught it; the cost is the day one of them is wrapped in a form, when a control that was a plain button
// becomes a submit button and the page reloads under the person using it. The fix is the declaration, not a behaviour change.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const SRC = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');

test('every <button> in index.html declares its type', () => {
  const missing = [];
  const re = /<button\b[^>]*>/g;
  let m;
  while ((m = re.exec(SRC))) {
    if (!/\stype\s*=/.test(m[0])) missing.push(m[0].slice(0, 80));
  }
  assert.deepEqual(missing, [], 'buttons with no type (a future form makes these submit): ' + missing.join(' | '));
});

test('the page still carries the buttons it had', () => {
  const buttons = (SRC.match(/<button\b/g) || []).length;
  assert.ok(buttons > 700, 'the page has its buttons: ' + buttons);
});

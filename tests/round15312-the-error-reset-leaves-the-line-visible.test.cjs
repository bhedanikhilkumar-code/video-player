// Guard: the download-card guard's error reset clears the sentence without hiding the line the app owns.
// Round 15312 (w4): the reset used to set hidden = true on #dlError before every code. The app writes its sentence and unhides
// the line on the way out of a failed request, but it does not unhide a line somebody else hid - so every code after the
// first read as silence, the guard waited its 20 s ceiling for each of 32 codes on three paths, and it died at its budget
// without ever naming what it was looking for. Measured with the reset fixed: bad_body 640 ms, bad_codec 1,094 ms,
// bad_format 1,022 ms, each with its own sentence.
// Run with: node tests/round15312-the-error-reset-leaves-the-line-visible.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'tests', 'round14118-every-code-reaches-the-card-a.browser.cjs'), 'utf8');

const resetLine = src.split('\n').find((l) => /const clearErr\s*=/.test(l));
assert.ok(resetLine, 'the guard still has a reset line to check: ' + resetLine);

// the property: the reset clears the text, and never writes `hidden` - the app owns that attribute
assert.match(resetLine, /textContent\s*=\s*''/, 'the reset clears the sentence: ' + resetLine.trim().slice(0, 140));
assert.ok(!/\.hidden\s*=/.test(resetLine), 'and it does not write hidden, which is the app\'s to set: ' + resetLine.trim().slice(0, 140));
assert.ok(!/removeAttribute\(\s*['"]hidden/.test(resetLine) && !/setAttribute\(\s*['"]hidden/.test(resetLine),
  'and it does not touch the attribute either: ' + resetLine.trim().slice(0, 140));

// and the guard's own budget stays a number this walk can meet: 32 codes at under 1.2 s each on three paths
const budget = (src.match(/GUARD-BUDGET:\s*(\d+)\s*s/) || [])[1];
assert.ok(budget, 'round14118 still declares a budget: ' + budget);
assert.ok(Number(budget) <= 420, 'and it is not propping up a slow walk with a big number: ' + budget + ' s');

console.log('ok - the reset leaves the line visible: ' + JSON.stringify({ budget: Number(budget), reset: resetLine.trim().slice(0, 80) }));

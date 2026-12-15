// The finder has a row for this control, and the row is named after it. Round 9126: this file used to pin the row's
// whole label-and-keywords string, so every copy edit to the keywords turned it red while the row itself was fine -
// six of them were red on main for that reason. The words a person types are covered by the browser sweep
// (tests/round9098), which asks every control's own printed words to find their row; what this file adds is that the
// row exists, that it points at this control, and that it is named after it.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');

const id = 'lpCopyLeftSecBtn';
assert.ok(src.includes('id="' + id + '"'), 'the control exists: ' + id);

const row = new RegExp('\\["([^"]+)",\\s*"[^"]*",\\s*"#' + id + '"\\]').exec(src);
assert.ok(row, 'the finder has a row that points at #' + id);
assert.equal(row[1], "Copy time left in seconds button", 'and the row is named after the control (' + row[1] + ')');

console.log('PASS the feature finder points Copy time left in seconds button at the ' + id + ' row');

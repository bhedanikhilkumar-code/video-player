// Round 12794 (worker 11, the chapters). The embedded chapter import marks a file as done so its chapters are not
// imported twice. That mark used to be written BEFORE the paste was applied, so a paste that added nothing would still
// be remembered as done and the file would never be offered its chapters again - the shape of every false confirmation
// this lane has fixed, waiting for the one input that makes the paste fail.
//
// The order is what this holds: the paste applies first, and the file is claimed only when rows actually arrived. It
// reads the page's own inline script, because that is where the import lives - not in any app-*.js bundle.
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
// Round 13001 (w2): the page as a browser assembles it - the embedded import is inline, so it is still here.
const html = require('./page-source.cjs')();

const start = html.indexOf('function addChapters(');
assert.ok(start > 0, 'the page still carries the embedded chapter import');
const end = html.indexOf('var doneFor =', start);
assert.ok(end > start, 'the import function has an end');
const body = html.slice(start, end);

// The three statements that matter, in the order they have to run.
const alreadyIdx = body.indexOf('__vpChEmbedded584(false)');
const pasteIdx = body.indexOf('go.click()');
const claimIdx = body.indexOf('__vpChEmbedded584(true)');

assert.ok(alreadyIdx > 0, 'the already-imported check is still there');
assert.ok(pasteIdx > 0, 'the paste is still applied');
assert.ok(claimIdx > 0, 'the file is still claimed once its chapters land');
assert.ok(alreadyIdx < pasteIdx, 'the already-imported check runs before the paste, so a done file is left alone');
assert.ok(pasteIdx < claimIdx, 'the file is claimed only after the paste is applied');

// And the claim is gated on rows arriving, not just on the click happening.
const between = body.slice(pasteIdx, claimIdx + 60);
assert.match(between, /querySelectorAll\("#lpChList li"\)\.length > chBefore/, 'the claim waits for rows to arrive: ' + between.trim());
assert.match(body.slice(0, pasteIdx), /var chBefore\d+ = document\.querySelectorAll\("#lpChList li"\)\.length/,
  'and the row count is taken before the paste: ' + body.slice(0, pasteIdx).trim().slice(-160));

console.log('round12794: the embedded chapters are claimed after they land, not before the paste');

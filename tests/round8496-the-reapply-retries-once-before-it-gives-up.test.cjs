// Round 8496 (worker 4), tooling: a lost re-apply gets one more attempt before the pull request is closed.
//
// A re-apply that commits at once can still lose the merge to the next lane's landing. Sixteen lanes land through that
// window and worker 3 lost the same round twice with an edit that applied cleanly both times, so the script now re-runs
// the prep against the newer tip and retries once, closing only if that also loses. This is the weakest kind of guard -
// a shape assertion on the source - because producing a real conflict twice in a row on demand is not something a test
// can do here. It is written as what it is and said so in the round's message.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

// The loop, its bound, and what it says while it runs.
assert.match(source, /for attempt in \(1, 2\):/, 'the re-apply runs a bounded loop of two attempts');
assert.match(source, /\(attempt %d of 2\)/, 'and says which attempt it is on');
assert.match(source, /attempt %d of 2 lost the merge too/, 'and says when an attempt lost');

// The close happens after the loop, not inside it: the for-else body is the only place that closes.
const loop = source.slice(source.indexOf('for attempt in (1, 2):'), source.indexOf("    # 4. The proof."));
const elsePart = loop.slice(loop.indexOf('            else:'));
assert.match(elsePart, /close_pull\(pr\['number'\], close_reason\('refused'/, 'the close is in the exhausted-loop branch');
assert.ok(!/close_pull/.test(loop.slice(0, loop.indexOf('            else:'))),
  'and nothing closes while an attempt is still to come');

// The single-attempt sentence is gone, so the old behaviour cannot come back by a bad merge.
assert.ok(!/stops after one retry/.test(source), 'the one-retry sentence is gone');
assert.match(source, /refused on both attempts/, 'and the give-up sentence counts both attempts');
console.log('round8496: the re-apply retries once and only closes after both attempts lose');

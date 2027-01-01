// Round 16205 (w3-storage sweep): a finished pass keeps its verdict when the run is stopped.
//
// A guard that measures at a phone width runs twice, and on this box a 150 s guard cannot be judged in one call. The
// harness used to throw the whole run away when the second pass was cut: "SKIP ... not judged (harness teardown)" or
// "not judged - the run was stopped by a signal", even though the first pass had finished every assertion. This guard
// reads the harness's source, because the behaviour it needs is only reachable by cutting a real run off, and it fails
// on the harness that came before this round.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const src = fs.readFileSync(path.join(__dirname, 'round538-harness.cjs'), 'utf8');

assert.ok(/VP_TEST_POINTER\s*===\s*'coarse'/.test(src), 'the coarse-pointer pass can be asked for on its own (VP_TEST_POINTER=coarse)');
assert.ok(/coarseOnly/.test(src), 'and the run knows which pointer pass it is');
assert.match(src, /PASS \('\+\(coarseOnly\?'coarse-pointer only':'fine-pointer only'\)/, 'a finished pass reports its verdict when the next pass cannot start');
assert.match(src, /global\.__vpPassesFinished/, 'the pass count reaches the signal handler');
assert.match(src, /global\.__vpCoarseOnly/, 'and so does which pass ran');
assert.match(src, /stopped by a signal before the other pointer pass/, 'a stopped run names the pass that did not run, and the flag that runs it');
assert.ok(!/not judged \(harness teardown\), counted apart from pass and fail/.test(src), 'and the old one-line "not judged" for a finished pass is gone');

console.log('PASS a finished pass keeps its verdict when the run is stopped, and the coarse pass can be run alone');

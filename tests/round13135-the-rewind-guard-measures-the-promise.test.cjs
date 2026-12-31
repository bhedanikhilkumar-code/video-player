// GUARD-BUDGET: 120s - this test runs 10702, which boots the app and drives the fake player
// Round 13135 (w12): 10702 went red on main at 11f055a6 at 53 s in a saturated sweep, and again alone at 51 s. It was not a
// regression - the same tree gave 13119 a fail at 1464 ms and then a pass, and under load 10702's own recorder never saw the
// rewind line. Its recorder sampled the toast every 40 ms and its promise was a 2000 ms floor with 100 ms of margin.
// This asserts the repair: the recorder is the toast's own DOM change, the promise is presence, order and no line between,
// and the floor has real headroom.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13135-the-rewind-guard-measures-the-promise.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const G = path.join(root, 'tests', 'round10702-the-rewind-sentence-lands-before-the-badge.browser.cjs');
const src = fs.readFileSync(G, 'utf8');

// 1) the recorder no longer samples on a timer, and it records on the toast's own change
assert.doesNotMatch(src, /setInterval\(/, '10702 does not sample the toast on a timer');
assert.match(src, /new MutationObserver\(read\)\.observe\(document\.body/, '10702 records the line on the toast\'s own DOM change');
assert.match(src, /characterData: true/, 'and it watches the text change, not only the element swap');

// 2) the promise is the shape: the rewind line is the line when the badge arrives, with nothing in between
// Round 13561 (w3): w9's 13528 replaced that one-line adjacency with a two-branch shape, and wrote the reason into 10702
// itself - the badge is raised a tick before the rewind in the same resume, so on a slower machine it is drawn for an
// instant first. What must not happen is the badge TAKING the line. The pin reads the shape 10702 has now: the badge is
// read after the rewind with nothing between and a 1200 ms hold, or it was drawn first and held the line for 250 ms at most.
assert.match(src, /const after = said\.slice\(rew \+ 1\)\.find\(/, '10702 looks for the badge after the rewind');
assert.match(src, /said\.slice\(rew \+ 1, said\.indexOf\(after\)\)/, '10702 refuses another line between the rewind and the badge');
assert.match(src, /after\.ms - said\[rew\]\.ms >= 1200/, '10702 keeps the rewind on the line long enough to read');
assert.match(src, /held <= 250/, 'and 10702 refuses a badge that was drawn first and held the line');
assert.match(src, /the rewind sentence is read/, '10702 still fails when the rewind sentence is never seen');

// 3) the clock floor is still there, with headroom rather than 100 ms
assert.doesNotMatch(src, />= 2000/, '10702 no longer requires 2000 ms, which had 100 ms of margin against a 300 ms spread');
assert.match(src, />= 1200/, '10702 keeps a clock floor at 1200 ms');
assert.match(src, /said\[rew\]\.ms < 1200/, 'and keeps the first-second assertion, which measured 310-465 ms');

// 4) and the repaired guard still passes, running the app
let out = '';
try {
  out = execFileSync(process.execPath, [G], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], env: process.env, timeout: 110000 });
} catch (e) {
  assert.fail('10702 fails on the repaired tree: ' + (((e.stdout || '') + (e.stderr || '')).slice(-700)));
}
assert.match(out, /PASS/, '10702 prints its PASS line (' + out.trim().split('\n').pop() + ')');
console.log('PASS the rewind guard records on the line itself and asserts the promise as presence, order and a floor with headroom');

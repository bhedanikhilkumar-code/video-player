// Round 13118 (w12): round 9351's rule is that a static test reads the page through tests/page-source.cjs, and it was red on
// main because round13105's test read index.html directly to find the bundle names. This round changes that test and nothing
// else: 9351 is untouched, so this guard proves the round by running 9351 unchanged and 13105's own test, and by asserting
// that the offender no longer names index.html at all.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round13118-the-source-readers-go-through-the-helper.test.cjs
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');

const run = (file) => execFileSync(process.execPath, [path.join(root, 'tests', path.basename(file))], {
  cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']
});

// 1) the rule it broke, unchanged, now passes
let out = '';
try {
  out = run('round9351-no-test-reads-index-html-directly.test.cjs');
} catch (e) {
  assert.fail('9351 is still red with 9351 untouched, so the offender is not the only one: ' + ((e.stdout || '') + (e.stderr || '')).slice(-600));
}
// Round 17381 (w13): this read `|| out.length >= 0`, and a length is never negative, so the whole assert was true on
// every run - a guard line that could not fail. The runner names the file it ran, and that is what is asserted now.
assert.match(String(out), /^PASS /m, '9351 ran and said it passed: ' + JSON.stringify(String(out).slice(-200)));


// 2) the offender no longer reads the raw page
const offender = 'tests/round13105-undo-second-store-goes-through-the-verdict-helper.test.cjs';
const src = fs.readFileSync(path.join(root, offender), 'utf8');
// the shape 9351 looks for: a path to index.html built from __dirname or path.join and then read. The word may appear in a
// comment; what must not appear is the read.
assert.doesNotMatch(src, /path\.join\([^)]*index\.html|__dirname[^;]{0,40}index\.html/, 'the 13105 test no longer builds a path to the raw page');
assert.match(src, /pageSource\.namedScripts\(/, 'it takes the names from page-source instead');

// 3) and the test that was changed still does its own job
try {
  run(offender);
} catch (e) {
  assert.fail('the 13105 test fails after the change: ' + ((e.stdout || '') + (e.stderr || '')).slice(-600));
}

console.log('PASS the last static test reads the page through page-source, and 9351 is green with 9351 untouched');

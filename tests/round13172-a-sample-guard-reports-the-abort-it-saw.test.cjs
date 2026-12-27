// Round 13172 (w9): the sample guard reported a landing's ABORT as a missing sample.
//
// round13097's guard drives a real landing and then asserts the landing printed its guard-sample line. When the landing cannot
// get that far - on a box without /downloads/vp/node_modules it stops with "ABORT: playwright is not loadable, so the page-load
// guard and the --test files cannot run" - the guard said "the landing ran its guard sample: <tail>", which reads as a fault in
// the sample. The reader then hunts a sampling bug that does not exist, which is what happened to this lane at 22:22.
//
// This guard drives that case on purpose: it runs round13097's guard with VP_13097_HIDE_PLAYWRIGHT set, so the inner landing
// looks for playwright in a directory that does not exist and aborts, and it asserts the failure carries the landing's own words.
// It is a message repair, not a behaviour one: the app was never wrong here, and nothing in the player changed.
const assert = require('node:assert/strict');
const cp = require('node:child_process');
const path = require('node:path');

const root = path.join(__dirname, '..');
const inner = path.join(root, 'tests', 'round13097-a-sample-run-is-not-repeated.test.cjs');

const out = cp.spawnSync(process.execPath, [inner], {
  cwd: root,
  encoding: 'utf8',
  timeout: 240000,
  env: { ...process.env, VP_13097_HIDE_PLAYWRIGHT: '1' },
});
const text = String(out.stdout || '') + String(out.stderr || '');

assert.notEqual(out.status, 0, 'the inner guard fails when the landing aborts before its sample: ' + text.slice(-900));
assert.match(text, /playwright is not loadable/,
  'the failure carries the landing\'s own ABORT line, so the reader sees the cause: ' + text.slice(-1400));
assert.match(text, /it aborted first/,
  'and it says the landing aborted rather than blaming the sample: ' + text.slice(-1400));

console.log('round 13172: a landing that aborted before its sample is reported with its abort');

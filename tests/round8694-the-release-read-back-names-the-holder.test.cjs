// Round 8694 (worker 4), tooling: what a landing says about the lock once its release has run.
//
// My own 8693 printed "THE LOCK IS STILL HELD after the release call - every lane will wait on it until it goes stale"
// on a landing whose lock was gone. The read-back had found a lock ref, but it was w5's: taken in the gap between my
// delete and my read. A line like that is a lie in the direction that costs every lane a wait, so the read-back has to
// say whose lock it is looking at.
//
// The ref's sha cannot answer it: the heartbeat re-points that ref every LOCK_BEAT seconds while a landing is alive, so
// the sha at the release is not the one acquire_lock returned. The lane in the lock commit's message does answer it, and
// that is what this reads.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const py = (expr) => JSON.parse(execFileSync('python3', ['-c',
  'import json, sys; sys.path.insert(0, "scripts"); import land; print(json.dumps(' + expr + '))'],
  { cwd: root, encoding: 'utf8' }).trim().split('\n').pop());

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

const MINE = 'w4/round8694-the-release-read-back-names-the-holder';

check('the lane is read out of the lock commit message, and a message without one reads as unknown', () => {
  assert.equal(py('land.lock_lane("land lock 2026-12-17T03:30:50Z by ' + MINE + '")'), MINE);
  assert.equal(py('land.lock_lane("land lock 2026-12-17T03:30:50Z")'), '',
    'a message that names no lane is unknown, not a guess');
  assert.equal(py('land.lock_lane("")'), '');
});

check('a ref naming this round\'s own lane is the one lock that is still held', () => {
  const [released, lines] = py('list(land.release_verdict("' + MINE + '", "' + MINE + '"))');
  assert.equal(released, false, 'this round still holds it, so the release did not take');
  assert.match(lines.join('\n'), /STILL HELD/, 'and it says so loudly: ' + lines.join(' | '));
});

check('a ref naming another lane is their landing, not a lock this round left behind', () => {
  const [released, lines] = py('list(land.release_verdict("' + MINE + '", "w5/10264-toast-atomic"))');
  assert.equal(released, true, 'this round\'s lock is gone, so the release took: ' + lines.join(' | '));
  const text = lines.join('\n');
  assert.match(text, /w5\/10264-toast-atomic/, 'and the line names who holds it now: ' + text);
  assert.ok(!/STILL HELD/.test(text), 'and it must not claim this round left the lock held: ' + text);
});

check('a ref whose message names no lane is reported as unproven, not as this round\'s lock', () => {
  const [released, lines] = py('list(land.release_verdict("' + MINE + '", ""))');
  assert.equal(released, false, 'nothing proves it, so it is not called released');
  const text = lines.join('\n');
  assert.ok(!/STILL HELD/.test(text), 'and it is not called held either: ' + text);
  assert.match(text, /refs\/locks\/land/, 'it says where to look: ' + text);
});

check('when the landing is already in, the line says that beside the holder', () => {
  const [, lines] = py('list(land.release_verdict("' + MINE + '", "w5/10264-toast-atomic", landed="commit abc and merge def"))');
  const text = lines.join('\n');
  assert.match(text, /already in|nothing is waiting on this round/, 'the landed state is carried: ' + text);
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');

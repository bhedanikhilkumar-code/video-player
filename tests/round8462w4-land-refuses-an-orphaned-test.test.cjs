// Round 8462 (worker 4): land.py refuses a landing whose --test file is not among --files.
//
// A test named on --test but left out of --files runs before the commit and is never committed, so the round's proof is
// a file that only ever lived in a sandbox. Worker 3 found round 9399's test had never reached the repo at all. The two
// flag lists are typed by hand, so one drifts from the other; land.py now refuses, and names the path it would have
// left behind. Asserted here through --check-only, so nothing is committed: the orphaned test is refused with its path
// in the message, and the same landing with the test in both lists passes the preflight.
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const base = spawnSync('git', ['rev-parse', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).stdout.trim();
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'land8462-'));
const SELF = 'tests/round8462w4-land-refuses-an-orphaned-test.test.cjs';

let failed = 0;
const check = (name, fn) => { try { fn(); console.log('PASS ' + name); } catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); } };

const write = (name, text) => { const p = path.join(tmp, name); fs.writeFileSync(p, text); return p; };
const msg = write('msg.txt', 'round 8462 orphaned-test test\n');

// scripts/land.py is the file the landing touches, so the patch has to declare its real base hash
const target = 'scripts/land.py';
const realHash = crypto.createHash('sha256')
  .update(spawnSync('git', ['cat-file', 'blob', base + ':' + target], { cwd: ROOT }).stdout).digest('hex');
const goodDecl = write('patch-good.py', 'BASEFILE_0 = "' + target + ' ' + realHash + '"\n');
const noMarkers = path.join(tmp, 'no-markers.txt');

function land(files, tests) {
  const args = ['scripts/land.py', '--branch', 'w4/orphaned-test', '--base', base,
    '--message-file', msg, '--title-file', msg, '--body-file', msg, '--files', ...files,
    '--patch', goodDecl, '--markers', noMarkers, '--check-only'];
  if (tests.length) args.push('--test', ...tests);
  const r = spawnSync('python3', args, { cwd: ROOT, encoding: 'utf8' });
  return { code: r.status, out: (r.stdout || '') + (r.stderr || '') };
}

check('a test named on --test but not among --files is refused, and the message names the path', () => {
  const r = land([target], [SELF]);
  assert.notEqual(r.code, 0, 'expected a refusal, got exit 0: ' + r.out.slice(-300));
  assert.match(r.out, /named by --test but not among --files/, r.out.slice(-400));
  assert.ok(r.out.includes(SELF), 'the message should name the path that would have been orphaned: ' + r.out.slice(-400));
});

check('the same landing with the test in both lists passes the preflight, so the check refuses only the orphan', () => {
  const r = land([target, SELF], [SELF]);
  assert.equal(r.code, 0, 'expected the preflight to pass, got exit ' + r.code + ': ' + r.out.slice(-400));
  assert.match(r.out, /preflight passed/, r.out.slice(-300));
});

check('a landing with no --test at all is not touched by this check', () => {
  const r = land([target], []);
  assert.equal(r.code, 0, 'expected the preflight to pass, got exit ' + r.code + ': ' + r.out.slice(-400));
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');

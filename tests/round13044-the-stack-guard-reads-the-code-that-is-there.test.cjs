// GUARD-BUDGET: 240 s - this guard runs round8934, which spawns scripts/land.py seven times and takes about 26 s alone.
//
// Round 13044 (w4): the stack guard asks the code, not the box.
//
// round8934 was red on main for two of its own checks, and neither was a budget problem. One accepted refusals that cannot
// fire in a clean tree while dying in claim_check on a box with no vault token; the other pinned an inline loop that round
// 12829 moved into round_steps_from. Both now ask land.py's functions instead of a landing run and a source grep.
//
// This guard asks three things: the dead line is gone, the two checks ask the functions, and then it runs round8934 itself,
// so the repair is proved by the guard it repairs.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const GUARD = path.join(ROOT, 'tests', 'round8934-a-stack-lands-two-rounds-with-one-gate.test.cjs');

let failed = 0;
const check = (name, fn) => {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' :: ' + e.message); }
};

check('the dead inline loop is gone from the stack guard', () => {
  const src = fs.readFileSync(GUARD, 'utf8');
  const pins = ['args.round_blobs', 'args\\.round_blobs'];
  assert.ok(pins.every((t) => src.indexOf(t) < 0),
    'round8934 still pins the inline per-round loop that round 12829 moved into round_steps_from');
});

check('both stack checks ask land.py\'s functions', () => {
  const src = fs.readFileSync(GUARD, 'utf8');
  assert.match(src, /land\.round_steps_from\(/, 'the commit check does not ask round_steps_from for its bytes');
  assert.match(src, /land\.check_round_blobs\(/, 'the shared-file check does not ask check_round_blobs');
  assert.match(src, /land\.shared_round_files\(/, 'the shared-file check does not ask shared_round_files');
});

check('the stack guard it repairs passes on this tree', () => {
  let out;
  try {
    out = execFileSync('node', [GUARD], { cwd: ROOT, encoding: 'utf8', timeout: 200000, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch (e) {
    throw new Error('round8934 still fails on this tree: ' + String((e.stdout || '') + (e.stderr || '')).split('\n')
      .filter((l) => l.indexOf('FAIL') === 0 || /check\(s\) failed/.test(l)).join(' | '));
  }
  assert.match(out, /all checks passed/, 'round8934 did not reach its summary: ' + out.split('\n').slice(-3).join(' | '));
});

if (failed) { console.log(failed + ' check(s) failed'); process.exit(1); }
console.log('all checks passed');

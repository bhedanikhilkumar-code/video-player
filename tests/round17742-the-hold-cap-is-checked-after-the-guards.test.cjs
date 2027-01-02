// Round 17742 (w4): the hold cap is checked again after the guards, and the record says whether a hold went over.
//
// Measured on 17718's own landing: it held the landing lock 416.5 s with cap=180 and the cap did not fire, because the only
// check was at the START of the guard phase and the guard phase itself took 400 s. The long guard phase is exactly the
// starvation the cap exists for, so the second check sits with the guards done and nothing committed yet, and the LOCK-HOLD
// line carries over=0 or over=1 so a hold past the cap is visible in the log it already prints.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const code = 'import json, sys, importlib.util\n' +
  'spec = importlib.util.spec_from_file_location("land", sys.argv[1])\n' +
  'm = importlib.util.module_from_spec(spec)\n' +
  'spec.loader.exec_module(m)\n' +
  'print(json.dumps({"over": [m.hold_over_cap(10, 180), m.hold_over_cap(416, 180), m.hold_over_cap(5, 0)],\n' +
  '                  "cap": [m.hold_cap_refusal(10, 180), bool(m.hold_cap_refusal(416, 180))]}))\n';
const read = JSON.parse(execFileSync('python3', ['-c', code, path.join(ROOT, 'scripts', 'land.py')],
  { cwd: ROOT, encoding: 'utf8', timeout: 60000 }).trim().split('\n').pop());

assert.deepEqual(read.over, [0, 1, 0],
  'a hold under the cap records 0, a hold past it records 1, and a cap of 0 turns both the marker and the refusal off: '
  + JSON.stringify(read.over));
assert.deepEqual(read.cap, [null, true],
  'and the refusal itself still fires only past the cap: ' + JSON.stringify(read.cap));

const source = fs.readFileSync(path.join(ROOT, 'scripts', 'land.py'), 'utf8');
const count = (needle) => source.split(needle).length - 1;
assert.equal(count('_cap_said = hold_cap_refusal(_held_for)'), 1,
  'the cap is checked once before the guard phase');
assert.equal(count('_cap_after = hold_cap_refusal(_held_after)'), 1,
  'and once again after it, with nothing committed yet');
assert.equal(count("over=%d'"), 1, 'the hold record carries the over marker exactly once');
assert.equal(count('hold_over_cap(time.time() - _LOCK_TAKEN_AT)'), 1, 'and it is computed from the same clock as the hold');

console.log('PASS the hold cap is checked again after the guards, and the record says whether the hold went over');

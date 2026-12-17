// Round 8607: the wall is not the whole budget. A lane spends work before it can wait for the lock, so the number it sizes its call
// from is prep + wall + a wait, and the printed line has to say which term it is short on - "under the wall" and "covers the wall
// but not the wait" are different sentences with different fixes. w5 lost three attempts killed after the gate, the smoke load and
// the test had all passed, which is the third case: everything ran and there was nothing left to wait with.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, json
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
out = {'prep': m.PREP_FLOOR, 'wall': m.REQUIRED_WALL, 'wait': m.LOCK_WAIT_TYPICAL, 'bundle': m.BUNDLE_PREP}
for b in (100, 119, 120, 125, 140, 155, 200):
    out[str(b)] = m.wall_note(b)
print(json.dumps(out))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

assert.strictEqual(r.wall, 120, 'the wall is ' + r.wall);
assert.strictEqual(r.prep, 1, 'the prep floor is ' + r.prep);
assert.strictEqual(r.wait, 30, 'the typical lock wait is ' + r.wait);
console.log('PASS the budget is read as ' + r.prep + ' s prep + ' + r.wall + ' s wall + ' + r.wait + ' s wait');

assert.ok(/short on the wall itself/.test(r['100']), 'a 100 s call is not told it is under the wall: ' + r['100']);
assert.ok(/short on the wall itself/.test(r['119']), 'a 119 s call is not told it is under the wall');

assert.ok(/wait for the lock is not/.test(r['125']), 'a 125 s call is not told the wait is what it lacks: ' + r['125']);
assert.ok(/arrives at the lock with nothing left/.test(r['140']), 'the 140 s sentence does not name the lock arrival');
assert.ok(!/short on the wall itself/.test(r['125']), 'a call above the wall is still told it is under the wall');
console.log('PASS 100 s and 119 s are told the wall, 125 s and 140 s are told the wait, and neither says the other');

assert.strictEqual(r['155'], '', 'a 155 s call was still warned');
assert.strictEqual(r['200'], '', 'a 200 s call was still warned');
console.log('PASS 155 s and 200 s calls print nothing');

assert.strictEqual(r.bundle, 105, 'the bundle prep is ' + r.bundle);
assert.ok(/about 105 s for a bundle round/.test(r['120']), 'the short-on-prep sentence does not name the bundle figure: ' + r['120']);
console.log('PASS the bundle prep figure travels with the sentence that needs it');

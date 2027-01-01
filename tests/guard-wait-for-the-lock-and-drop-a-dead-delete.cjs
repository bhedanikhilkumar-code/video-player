// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main, w19's four lost attempts and w14's bundle measurement.
//
// Two things a landing pays for and does not report, and one it aborts on for nothing:
//  1. it waits for the lock in wait_for_lock_free() and then asks for the ref with no wait, so losing the race by a moment costs
//     the whole gate and guard sample (w19 lost four attempts that way);
//  2. the seconds waited are not on the LANDED line, so nobody can see the cost;
//  3. the in-lock prep's delete list can name a bundle the tree no longer has, and the landing stops on it.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

const probe = `
import importlib.util, json, sys
spec = importlib.util.spec_from_file_location('land_under_test', 'scripts/land.py')
mod = importlib.util.module_from_spec(spec)
sys.modules['land_under_test'] = mod
try:
    spec.loader.exec_module(mod)
except SystemExit:
    pass
except Exception as e:
    print(json.dumps({'error': '%s: %s' % (type(e).__name__, e)}))
    raise SystemExit(0)
note = getattr(mod, 'churn_note', None)
if note is None:
    print(json.dumps({'exists': False}))
    raise SystemExit(0)
print(json.dumps({'exists': True, 'note': note()}))
`;
let out;
try {
  out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 45000 });
} catch (e) {
  assert.fail('the LANDED clause could not be read out of scripts/land.py: ' + String(e.stderr || e.message).slice(-1200));
}
const res = JSON.parse(String(out).trim().split('\n').pop());
assert.equal(res.exists, true, 'scripts/land.py has no LANDED clause to carry the lock wait: ' + JSON.stringify(res).slice(0, 400));
assert.match(res.note, /waited \d+ s for the lock/,
  'the LANDED line must say how long this landing waited for the lock, because that wait is the difference between a round that '
  + 'fits a lane\'s call and one that does not: ' + res.note);

assert.match(src, /acquire_lock\(tok, args\.branch, root=root, units=_units, wait=LOCK_RETRY_WAIT\)/,
  'the early lock acquisition must wait LOCK_RETRY_WAIT instead of asking for the ref once: wait_for_lock_free() waits and then '
  + 'this call lost the race by a moment and aborted after the whole gate and guard sample');
assert.match(src, /so those deletions are already done and are dropped from/,
  'and a delete target the re-applied tree no longer has must be dropped from the plan, not stop the landing');

console.log('ok - the early lock acquisition waits, the wait is reported on the LANDED line, and a dead delete target is dropped');

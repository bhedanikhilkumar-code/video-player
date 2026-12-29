// GUARD-BUDGET: 60 s
// Round 16038 (w13), measured on the real lock: after the wait broke a dead holder's ref, the cached git answer still said the ref was there, so
// the loop slept and asked again for 29 s while the fleet waited behind a lock nobody held.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def break_skips_the_poll(root):'), 'a wait that cleared the lock must not poll for it again');
assert.equal((src.match(/if break_skips_the_poll\(root\):\n\s+git_polled\[0\] = None/g) || []).length, 3,
  'all three ways the wait clears a lock - abandoned, the lane\'s own killed caller, and a plain stale ref - clear the cached git answer');
assert.ok(src.includes("_rule_fixture(root, 'break-retry.py')"), 'the rule is a committed fixture the guard can drive');
assert.ok(src.includes('if holder_pid is not None and lock_pid_alive(holder_pid):'),
  'and a live pid on this box is still never cleared, whatever its stamp says');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('br', os.path.join('tests', 'fixtures', 'break-retry.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)
assert m.skip_poll_after_break() is True, 'a lock this call just deleted is not one to poll for'
assert m.backoff_after(0) == 0, 'the first create after a break goes at once, with no sleep'
assert m.backoff_after(1) is None, 'and a refused create goes back to the normal wait, not a tighter loop'
assert m.may_clear(True, 300, 40) is False, 'a live holder is never cleared, however old its stamp'
assert m.may_clear(False, 45, 40) is True, 'a dead holder past the threshold is cleared'
assert m.may_clear(False, 5, 40) is False, 'and one inside the threshold is a working lane'
assert land.break_skips_the_poll('.') is True, 'land.py asks the rule'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a break tries the lock at once');

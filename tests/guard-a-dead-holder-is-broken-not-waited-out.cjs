// GUARD-BUDGET: 60 s
// Round 16030 (w13), measured on the real lock: a lock naming a holder that does not exist survived a 44 s take with the stale threshold at
// 6 s. The beat dropped the pid from the message, and the wait's fast path never asked the abandonment rule.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def beat_lock_message(root, stamp, lane):'), 'the beat must write the identity the take wrote');
assert.ok(src.includes("'message': beat_lock_message(root, stamp, lane)"), 'and the beat must use it, not its own shorter message');
assert.ok(src.includes("globals()['_LOCK_IDENTITY'] = {"), 'the identity is kept where the take writes it');
assert.ok(src.includes('def stale_break_due(root, age, since_last_try'), 'the wait needs to know when to ask whether a hold is dead');
assert.ok(src.includes('if stale_break_due(root, _age, time.time() - _last_try):'),
  'and the git poll asks it - that is the path a dead holder takes, because its ref never moves');
assert.ok(src.includes('if break_if_abandoned(root, tok):'), 'asking is followed by the break itself');
assert.ok(src.includes("_rule_fixture(root, 'stale-lock.py')"), 'the rule is a committed fixture the guard can drive');

const probe = `
import importlib.util, os, sys
sys.path.insert(0, 'scripts')
import land
spec = importlib.util.spec_from_file_location('sl', os.path.join('tests', 'fixtures', 'stale-lock.py'))
m = importlib.util.module_from_spec(spec)
spec.loader.exec_module(m)

take = 'land lock 2026-12-29T00:00:00Z by w13/round-16030 unit all pid 4242 run abc123'
assert m.same_identity(take, m.beat_message('2026-12-29T00:00:20Z', 'w13/round-16030', 'all', 4242, 'abc123')) is True, \\
    'a beat carries the same lane, pid and run as the take'
assert m.same_identity(take, 'land lock 2026-12-29T00:00:20Z by w13/round-16030') is False, \\
    'the old beat dropped the pid, which is what made a dead holder unreadable'
assert m.same_identity(take, m.beat_message('2026-12-29T00:00:20Z', 'w13/round-16030', 'all', 999, 'abc123')) is False, \\
    'a beat under another pid is another process'

assert m.break_due(45, 40, 60, 20) is True, 'a hold past LOCK_DEAD_AFTER is asked about'
assert m.break_due(39, 40, 60, 20) is False, 'a hold inside the threshold is a working lane, not a corpse'
assert m.break_due(45, 40, 5, 20) is False, 'and it is not asked again inside one beat'
assert m.break_due(None, 40, 60, 20) is False, 'an unreadable age asks nothing'
assert land.stale_break_due('.', 45, 60) is True and land.stale_break_due('.', 30, 60) is False, 'land.py asks the rule'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 40000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a dead holder is broken, not waited out');

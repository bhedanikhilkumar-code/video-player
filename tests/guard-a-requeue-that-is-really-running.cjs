// GUARD-BUDGET: 60 s
// Round 153xx (w13), from main: a requeue must be running before it is claimed, and bounded.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const probe = `
import os, types
m = types.ModuleType('land')
m.__file__ = os.path.join(os.getcwd(), 'scripts', 'land.py')
exec(compile(open(m.__file__, encoding='utf-8').read(), m.__file__, 'exec'), m.__dict__)

m.REQUEUE_LIVENESS_SECONDS = 0

# A child that is running is a requeue, and it carries the next hop.
class Alive:
    pid = 4242
    def poll(self): return None
m.subprocess.Popen = lambda *a, **k: Alive()
os.environ.pop('VP_NO_REQUEUE', None); os.environ.pop('VP_REQUEUED', None)
os.environ['VP_REQUEUE_DEPTH'] = '0'
assert m.requeue_after_lock() is True, 'a running child is a requeue'

# A child that has already exited is not.
class Dead:
    pid = 4243
    def poll(self): return 1
m.subprocess.Popen = lambda *a, **k: Dead()
assert m.requeue_after_lock() is False, 'a child that exited at once must not be claimed as a requeue'

# And the chain is bounded.
m.subprocess.Popen = lambda *a, **k: Alive()
os.environ['VP_REQUEUE_DEPTH'] = str(m.REQUEUE_MAX_HOPS)
assert m.requeue_after_lock() is False, 'a chain longer than the bound must stop'

# The old switch still means what it meant: a requeued child counts as one hop, and may still hop again inside the bound.
os.environ.pop('VP_REQUEUE_DEPTH', None)
os.environ['VP_REQUEUED'] = '1'
assert m.requeue_after_lock() is True, 'a requeued child is one hop in, not the end of the chain'
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 50000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a requeue is checked and bounded');

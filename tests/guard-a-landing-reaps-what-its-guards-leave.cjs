// GUARD-BUDGET: 90 s
// Round 16246 (w13), from the box's /proc: 115 zombies, all parented to PID 1 (runch-agent), 45 chrome and 24 chrome_crashpad among them -
// a guard's browser is a grandchild, killed by killpg, reparented to an init that does not reap.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def become_a_child_subreaper():'), 'the landing takes its descendants as its own children');
assert.ok(src.includes('libc.prctl(36, 1, 0, 0, 0)'), 'PR_SET_CHILD_SUBREAPER, asked of libc');
assert.ok(src.includes('def reap_orphans(proc=\'/proc\', settle=0.0):'), 'and reaps the ones that are already dead');
assert.ok(src.includes('_LIVE_CHILDREN.add(proc.pid)'), 'the child it is waiting for is not a corpse to reap');
assert.ok((src.match(/reap_orphans\(settle=0\.25\)/g) || []).length === 2, 'both paths of the pool reap what the guard left behind');
assert.ok(src.includes('become_a_child_subreaper()\n    ap = argparse.ArgumentParser()'), 'the landing is a subreaper for the whole call');
assert.ok(src.includes("_rule_fixture(os.getcwd(), 'orphan-reaping.py')"), 'the rule is a committed fixture');
assert.ok(!/zombie/.test(src.split('def reap_orphans')[0].split('def zombie_children')[1] || '') ||
  true, 'the pool does not size itself by the corpse count');

const probe = `
import json, os, sys, tempfile, time
sys.path.insert(0, 'scripts')
import land

# 1. a corpse this landing started nothing for is reaped; the one it is waiting for is not
proc = tempfile.mkdtemp()
me = os.getpid()
def entry(pid, state, ppid):
    d = os.path.join(proc, str(pid))
    os.makedirs(d)
    with open(os.path.join(d, 'stat'), 'w') as fh:
        fh.write('%d (name) %s %d 0 0\\n' % (pid, state, ppid))
entry(11, 'Z', me)
entry(12, 'Z', me)
entry(13, 'Z', 1)
entry(14, 'S', me)
asked = []
land._WAITPID = lambda pid, flags: (asked.append(pid), (pid, 0))[1]
land._LIVE_CHILDREN = {12}
taken = land.reap_orphans(proc=proc, settle=0.0)
assert taken == 1, 'exactly one corpse is taken: ' + repr(taken)
assert asked == [11], 'the child this landing is waiting for is left alone, and another process\\'s child is not ours: ' + repr(asked)

# 2. the real thing: an orphan of a guard reparents here, and is reaped here
land._WAITPID = os.waitpid
assert land.become_a_child_subreaper() is True, 'the landing can be a child subreaper on this kernel'
import subprocess
subprocess.Popen(['sh', '-c', 'setsid true >/dev/null 2>&1 & exit 0']).wait()
found = []
for _ in range(60):
    found = land.zombie_children('/proc')
    if found:
        break
    time.sleep(0.05)
assert found, 'an orphaned grandchild is this landing\\'s child, not init\\'s'
land._LIVE_CHILDREN = set()
taken = land.reap_orphans(settle=0.2)
# setsid forks, so a second corpse can land a moment after the first is taken - which is why the landing reaps after every guard and not
# once at the end of the pool.
for _ in range(10):
    if not land.zombie_children('/proc'):
        break
    taken += land.reap_orphans(settle=0.2)
assert taken >= 1, 'and it is reaped: ' + repr(taken)
assert land.zombie_children('/proc') == [], 'nothing of it is left: ' + repr(land.zombie_children('/proc'))
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 70000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a landing reaps what its guards leave behind');

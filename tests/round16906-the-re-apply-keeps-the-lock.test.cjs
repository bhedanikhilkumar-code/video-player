// GUARD-BUDGET: 30 s
// Round 16906 (w4): the re-apply that follows a refused merge keeps the landing lock.
//
// The class w2, w3, w14 and w8 all lost rounds to tonight: the merge is refused, the retry loop gives the lock BACK, re-applies the
// round onto the tip main is on now, takes the lock again and merges - and another lane lands in between, so the commit is dirty
// again, the merge is refused again, the attempts run out and the pull request is closed.
//
// Drives reapply_under_the_lock itself: the tree moves to the given tip before the prep runs, the prep runs on it with the landing's
// own environment and the shell the landing uses, nothing releases the lock on the way, and the retry block no longer gives the lock
// back before the prep.
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');
const ROOT = path.resolve(__dirname, '..');

const driver = `
import json, sys
sys.path.insert(0, ${JSON.stringify(path.join(ROOT, 'scripts'))})
import land

order = []
released = []
land.release_lock = lambda *a, **k: released.append(list(a) + [k])

def move(root, base, why):
    order.append(('move', base, why))

class R:
    returncode = 0
    stdout = 'base abcdef12\\nfiles scripts/land.py\\n'
    stderr = ''

def run(cmd, **kw):
    order.append(('run', cmd, kw.get('cwd'), kw.get('env')))
    return R()

fn = getattr(land, 'reapply_under_the_lock', None)
if fn is None:
    print('RESULT ' + json.dumps({'present': False}))
else:
    proc = fn('/tmp/tree', 'b' * 40, 'python3 prep.py', {'VP_NUM': '16906'}, move=move, run=run)
    src = open(${JSON.stringify(path.join(ROOT, 'scripts', 'land.py'))}, encoding='utf-8').read()
    at = src.find('reapply_under_the_lock(root, main_now')
    window = src[max(0, at - 1600):at] if at >= 0 else ''
    out = {'present': True,
           'order': [o[0] for o in order],
           'base': order[0][1] if order and order[0][0] == 'move' else None,
           'cmd': order[1][1] if len(order) > 1 else None,
           'cwd': order[1][2] if len(order) > 1 else None,
           'env': (order[1][3] or {}).get('VP_NUM') if len(order) > 1 else None,
           'released': released,
           'rc': proc.returncode,
           'release_before_prep': 'release_lock(tok, lane=args.branch)' in window,
           'why': order[0][2] if order and order[0][0] == 'move' else None}
    print('RESULT ' + json.dumps(out))
`;

const out = execFileSync('python3', ['-c', driver], { encoding: 'utf8' });
const m = out.match(/RESULT (\{.*\})/);
assert.ok(m, 'the probe should report the step: ' + out.slice(-600));
const v = JSON.parse(m[1]);

assert.equal(v.present, true, 'the re-apply is a step of its own, so the lock can be kept across it: ' + JSON.stringify(v));
assert.deepEqual(v.order, ['move', 'run'], 'the tree moves to the tip first, and then the prep runs on it: ' + JSON.stringify(v.order));
assert.equal(v.base, 'b'.repeat(40), 'and it moves to the tip main is on now, not to the base the round was built on: ' + String(v.base));
assert.deepEqual(v.cmd, ['sh', '-c', 'python3 prep.py'], 'the prep runs the way the landing runs it: ' + JSON.stringify(v.cmd));
assert.equal(v.cwd, '/tmp/tree', 'in the landing tree: ' + String(v.cwd));
assert.equal(v.env, '16906', 'with the landing own environment, so the round knows its number: ' + String(v.env));
assert.deepEqual(v.released, [], 'and nothing gives the lock back on the way - that is the whole point: ' + JSON.stringify(v.released));
assert.equal(v.release_before_prep, false,
  'the retry block does not release the lock before the prep any more, so the re-apply and the merge are one acquisition');
assert.equal(String(v.why).split('%s').length - 1, 1,
  'the message handed to move is the format string move_tree_onto expects, not one it has already substituted: ' + String(v.why));
assert.ok(String(v.why).indexOf('b'.repeat(8)) < 0,
  'and it carries no substituted sha, because move_tree_onto substitutes the tip itself: ' + String(v.why));
assert.equal(v.rc, 0, 'the step hands the prep back to the caller, so its failure path is unchanged: ' + String(v.rc));

console.log('ok - the re-apply moves the tree, runs the prep and keeps the lock, so the merge that follows is the same breath');

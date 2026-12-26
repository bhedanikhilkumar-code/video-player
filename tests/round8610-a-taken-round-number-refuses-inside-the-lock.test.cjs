// Round 8610: three collisions in one night. w10 grepped for its number, saw another lane's commit in the same output, and landed
// anyway; w5 lost 10006 to a lane that took the number while it retried. The merge sha is the handle so nothing breaks, but a number
// with two owners makes every note ambiguous. The check runs inside the lock, right before the push, because a number that was free
// at prep time can be taken by the time the lock is ours. This drives the real check_round_number against a synthetic git log.
const assert = require('assert');
const {execFileSync} = require('child_process');

const PY = `
import sys, io, json, contextlib
sys.path.insert(0, 'scripts')
import importlib.util
spec = importlib.util.spec_from_file_location('land', 'scripts/land.py')
m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)

LOG = 'bebeaa8f2ff5f6a87c96f0531bc8e304970fca11 Round 10006, playlists lane. Source only, no product change.'
OTHER = 'deadbeefdeadbeefdeadbeefdeadbeefdeadbeef Round 100060: a different number entirely'

def fake_git(output):
    class R: pass
    r = R(); r.returncode = 0; r.stdout = output
    return lambda *a: r

def run(message, log, allow=None):
    buf = io.StringIO()
    code = None
    with contextlib.redirect_stdout(buf):
        try:
            res = m.check_round_number('/tmp', message, allow=allow, git=fake_git(log))
        except SystemExit as e:
            res = None; code = e.code
    return {'printed': buf.getvalue(), 'result': res, 'exit': code}

print(json.dumps({
    'taken': run('Round 10006: something else entirely', LOG),
    'fresh': run('Round 8610: a fresh number', LOG),
    'allowed': run('Round 10006: the re-land', LOG, allow=True),
    'none': run('no number on this line at all', LOG),
    'prefix': run('Round 10006: a real round', OTHER),
    'body_mentions': run('A subject with no round number in it' + chr(10) + chr(10) + 'This repairs what Round 10006 left behind, and Round 10006 is taken.', LOG),
}))
`;
const r = JSON.parse(execFileSync('python3', ['-c', PY], {cwd: process.cwd(), encoding: 'utf8'}).trim().split('\n').pop());

// 1. A taken number refuses, names the commit, and offers both ways out.
assert.strictEqual(r.taken.exit, 6, 'a taken number did not refuse (exit ' + r.taken.exit + ')');
assert.ok(/already on origin\/main/.test(r.taken.printed), 'the refusal does not say why: ' + r.taken.printed);
assert.ok(/bebeaa8f/.test(r.taken.printed), 'the refusal does not name the existing commit: ' + r.taken.printed);
assert.ok(/--allow-taken-round/.test(r.taken.printed), 'the refusal does not offer the override: ' + r.taken.printed);
console.log('PASS a taken number refuses, names bebeaa8f, and offers the override: ' + r.taken.printed.trim().split('\n')[0]);

// 2. A fresh number passes silently - no exit and nothing printed.
assert.strictEqual(r.fresh.exit, null, 'a fresh number was refused');
assert.strictEqual(r.fresh.printed, '', 'a fresh number printed something: ' + r.fresh.printed);
assert.deepStrictEqual(r.fresh.result, ['8610', null], 'a fresh number did not return its number');

// 3. The override lets a genuine re-land through, and says it did.
assert.strictEqual(r.allowed.exit, null, 'the override was ignored');
assert.ok(/treated as a re-land/.test(r.allowed.printed), 'the override is not reported: ' + r.allowed.printed);

// 4. No number in the message is not a refusal.
assert.strictEqual(r.none.exit, null, 'a message without a round number was refused');
assert.deepStrictEqual(r.none.result, [null, null], 'a message without a number returned one');

// 5. A longer number that merely starts the same way is a different number, not a collision.
assert.strictEqual(r.prefix.exit, null, '10006 collided with 100060');
// 6. Round 8689: the subject decides. A body that names a taken round is prose, not a claim on that number.
assert.strictEqual(r.body_mentions.exit, null, 'a body mentioning a taken round refused the landing: ' + r.body_mentions.printed);
assert.deepStrictEqual(r.body_mentions.result, [null, null], 'a number was read out of the body: ' + JSON.stringify(r.body_mentions.result));
console.log('PASS a body that mentions a taken round passes when the subject carries a free one');
console.log('PASS a fresh number is silent, the override is reported, no number is not a refusal, and 10006 does not collide with 100060');

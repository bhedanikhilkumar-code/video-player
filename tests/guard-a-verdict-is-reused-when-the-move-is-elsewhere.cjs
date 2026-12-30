// GUARD-BUDGET: 90 s
// Round 16051 (w13), from w2's 16180: a 262 s guard re-run on every re-apply inside the lock makes an attempt 15-24 minutes while main moves every
// ~30 s, so a long guard never wins a merge. The verdict is reused when the move touched none of the round's own files, and run again when it did.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def base_move_touches_round(root, old_base, new_base, files):'), 'the move is compared against the round\u0027s own files');
assert.ok(src.includes("globals()['_BASE_BEFORE_MOVE'] = args.base"), 'the base from before the move is kept');
assert.ok(src.includes('_reuse = bool(reuse_the_verdict()'), 'and the re-apply asks whether it may reuse the verdict');
assert.ok(src.includes('their verdict is reused, and it is the gate'), 'the log says the verdict was reused, not re-run');

const probe = `
import io, os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land

tmp = tempfile.mkdtemp(prefix='reuse-')
def git(*args):
    return subprocess.run(['git'] + list(args), cwd=tmp, capture_output=True, text=True)
git('init', '-q'); git('config', 'user.email', 'g@e.com'); git('config', 'user.name', 'g')
os.makedirs(os.path.join(tmp, 'scripts'))
io.open(os.path.join(tmp, 'scripts', 'mine.py'), 'w').write('a = 1\\n')
io.open(os.path.join(tmp, 'scripts', 'theirs.py'), 'w').write('b = 1\\n')
git('add', '-A'); git('commit', '-qm', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()

# a move that touches a file this round does not name
io.open(os.path.join(tmp, 'scripts', 'theirs.py'), 'w').write('b = 2\\n')
git('add', '-A'); git('commit', '-qm', 'elsewhere')
moved = git('rev-parse', 'HEAD').stdout.strip()
assert land.base_move_touches_round(tmp, base, moved, ['scripts/mine.py']) is False, 'a move elsewhere does not touch this round'
assert land.base_move_touches_round(tmp, base, moved, ['scripts/theirs.py']) is True, 'a move in the round\\'s own file does'
assert land.base_move_touches_round(tmp, base, moved, []) is True, 'no files named, no reuse'
assert land.base_move_touches_round(tmp, base, base, ['scripts/mine.py']) is False, 'the same base is not a move'
assert land.reuse_the_verdict() is True, 'the rule is read from its fixture'
subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 80000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a verdict is reused when the move is elsewhere');

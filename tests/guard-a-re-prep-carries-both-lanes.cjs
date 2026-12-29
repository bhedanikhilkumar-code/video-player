// GUARD-BUDGET: 90 s
// Round 16050 (w13): two lanes that both touch scripts/land.py. The second one's re-prep on the new tip must carry BOTH changes, and a prep that
// does not apply its own change must be refused - the "the re-applied tree carries the base's own bytes" case. Driven on a scratch repository, so
// no landing and no network are involved.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
assert.ok(fs.existsSync(path.join(root, 'scripts', 'land.py')), 'the tool is here');

const probe = `
import io, os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land

tmp = tempfile.mkdtemp(prefix='re-prep-')
def git(*args):
    return subprocess.run(['git'] + list(args), cwd=tmp, capture_output=True, text=True)

git('init', '-q')
git('config', 'user.email', 'g@example.com')
git('config', 'user.name', 'g')
os.makedirs(os.path.join(tmp, 'scripts'))
with io.open(os.path.join(tmp, 'scripts', 'land.py'), 'w', encoding='utf-8') as fh:
    fh.write('def one():\\n    return 1\\n')
git('add', '-A'); git('commit', '-qm', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()

# lane A lands a change to the same file, so the tip moves under lane B
with io.open(os.path.join(tmp, 'scripts', 'land.py'), 'a', encoding='utf-8') as fh:
    fh.write('\\n# lane A\\n')
git('add', '-A'); git('commit', '-qm', 'lane A')
newbase = git('rev-parse', 'HEAD').stdout.strip()

# lane B's prep, the way the lander runs it: reset to the tree it was given, then apply the round's change
prep = os.path.join(tmp, 'prep-b.sh')
with io.open(prep, 'w', encoding='utf-8') as fh:
    fh.write('#!/bin/sh\\nset -e\\nBASE="\${VP_TREE_BASE:-\${VP_BASE:-$(git rev-parse HEAD)}}"\\n'
             'git reset --hard -q "$BASE"\\n'
             'printf "\\\\n# lane B\\\\n" >> scripts/land.py\\n')
subprocess.run(['sh', prep], cwd=tmp, capture_output=True, text=True, env=dict(os.environ, VP_TREE_BASE=newbase))
body = io.open(os.path.join(tmp, 'scripts', 'land.py'), encoding='utf-8').read()
assert '# lane A' in body and '# lane B' in body, 'the re-prep carries both lanes: ' + body
back = land.named_files_back_at_base(tmp, newbase, ['scripts/land.py'], [])
assert back == [], 'and the round change is on the tree, so nothing is "back at the base": %r' % (back,)

# a prep that does not apply its change is refused, which is the abort this protects
subprocess.run(['git', 'reset', '--hard', '-q', newbase], cwd=tmp, capture_output=True, text=True)
back = land.named_files_back_at_base(tmp, newbase, ['scripts/land.py'], [])
assert back == ['scripts/land.py'], 'a tree that never got the change is refused: %r' % (back,)
subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 80000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a re-prep carries both lanes, and a prep that does not apply is refused');

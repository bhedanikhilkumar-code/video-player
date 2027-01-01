// GUARD-BUDGET: 90 s
// Round 16226 (w13): sixteen landings in this lane stopped on "the re-applied tree carries the base's own bytes", asked once on a tree that was
// re-prepped inside the lock while the tip was moving. The refusal gets one more prep before it stops, and still stops when the change is missing.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = fs.readFileSync(path.join(root, 'scripts', 'land.py'), 'utf8');

assert.ok(src.includes('def retry_the_reprep(root, base, prep, files, delete):'), 'a collision can run the prep once more');
assert.ok(src.includes('if one_more_prep() and retry_the_reprep(root, args.base, args.prep, args.files, args.delete):'),
  'and the refusal asks it before it stops');
assert.ok(/if _back:\n\s+stop\(5, 'the re-applied tree carries/.test(src), 'a change that is still missing still stops the landing');

const probe = `
import io, os, subprocess, sys, tempfile
sys.path.insert(0, 'scripts')
import land

tmp = tempfile.mkdtemp(prefix='onemore-')
def git(*args):
    return subprocess.run(['git'] + list(args), cwd=tmp, capture_output=True, text=True)
git('init', '-q'); git('config', 'user.email', 'g@e.com'); git('config', 'user.name', 'g')
os.makedirs(os.path.join(tmp, 'scripts'))
io.open(os.path.join(tmp, 'scripts', 'mine.py'), 'w').write('a = 1\\n')
git('add', '-A'); git('commit', '-qm', 'base')
base = git('rev-parse', 'HEAD').stdout.strip()

# a prep that applies its change: the retry finds it and the landing carries on
good = os.path.join(tmp, 'good.sh')
io.open(good, 'w').write('#!/bin/sh\\nset -e\\nprintf "\\\\nb = 2\\\\n" >> scripts/mine.py\\n')
assert land.retry_the_reprep(tmp, base, 'sh ' + good, ['scripts/mine.py'], []) is True, 'a prep that applies is a pass'
assert 'b = 2' in io.open(os.path.join(tmp, 'scripts', 'mine.py')).read()

# a prep that applies nothing: the refusal stands
git('reset', '--hard', '-q', base)
nothing = os.path.join(tmp, 'nothing.sh')
io.open(nothing, 'w').write('#!/bin/sh\\nset -e\\ntrue\\n')
assert land.retry_the_reprep(tmp, base, 'sh ' + nothing, ['scripts/mine.py'], []) is False, 'a prep that changes nothing is not a pass'

# a prep that fails: the refusal stands
bad = os.path.join(tmp, 'bad.sh')
io.open(bad, 'w').write('#!/bin/sh\\nexit 3\\n')
assert land.retry_the_reprep(tmp, base, 'sh ' + bad, ['scripts/mine.py'], []) is False, 'a prep that fails is not a pass'
assert land.retry_the_reprep(tmp, base, '', ['scripts/mine.py'], []) is False, 'no prep, no retry'
subprocess.run(['rm', '-rf', tmp], capture_output=True, text=True)
print('ok')
`;
const out = execFileSync('python3', ['-c', probe], { cwd: root, encoding: 'utf8', timeout: 80000 });
assert.match(out, /ok/, 'the probe must complete');
console.log('ok - a collision gets one more prep');

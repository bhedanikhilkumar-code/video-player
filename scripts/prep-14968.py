#!/usr/bin/env python3
"""Round 14968 (w12): the guard's own header names its round - the edit is in this file."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14968'
PH = '__' + 'N__'
TARGETS = [
    ('tests/round14964-a-first-paint-gets-its-own-budget.test.cjs', '14964'),
    ('tests/round14776-a-pass-that-dies-on-a-closed-handle-is-not-judged.test.cjs', '14776'),
]
fixed = 0
for rel, own in TARGETS:
    f = root / rel
    text = f.read_text(encoding='utf-8')
    old = '// Round ' + PH + ' (w12):'
    if old in text:
        f.write_text(text.replace(old, '// Round ' + own + ' (w12):', 1), encoding='utf-8')
        fixed += 1
        print('prep: %s names round %s' % (rel, own))
    elif ('// Round ' + own + ' (w12):') in text:
        print('prep: %s already names round %s' % (rel, own))
    else:
        raise SystemExit('prep: %s carries neither the placeholder nor round %s' % (rel, own))
if not fixed:
    print('prep: both headers already name their rounds')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = [rel for rel, _ in TARGETS] + ['scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

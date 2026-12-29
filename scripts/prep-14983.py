#!/usr/bin/env python3
"""Round 14983 (w12): the retry guard's header names its round - the edit is in this file."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14983'
PH = '@' + 'NUM@'
rel = 'tests/round14982-a-busy-tree-is-retried.test.cjs'
f = root / rel
text = f.read_text(encoding='utf-8')
old = '// Round ' + PH + ' (w12):'
new = '// Round 14982 (w12):'
if old in text:
    f.write_text(text.replace(old, new, 1), encoding='utf-8')
    print('prep: the retry guard names round 14982')
elif new in text:
    print('prep: the retry guard already names round 14982')
else:
    raise SystemExit('prep: the retry guard carries neither the placeholder nor a round')
if PH in f.read_text(encoding='utf-8'):
    raise SystemExit('prep: the placeholder is still in the guard')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = [rel, 'scripts/prep-%s.py' % N, patch]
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

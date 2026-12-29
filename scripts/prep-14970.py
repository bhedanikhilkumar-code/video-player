#!/usr/bin/env python3
"""Round 14970 (w12): round13175's guard names itself - the edit is in this file."""
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14970'
PH = '__' + 'N__'
rel = 'tests/round13175-five-labels-never-translated.browser.cjs'
f = root / rel
text = f.read_text(encoding='utf-8')
OLD_H = '// Round ' + PH + ' (w12, Hindi and Gujarati coverage):'
NEW_H = '// Round 13175 (w12, Hindi and Gujarati coverage):'
OLD_R = '// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round' + PH + '-six-labels-never-translated.browser.cjs'
NEW_R = '// Run: node tests/round13175-five-labels-never-translated.browser.cjs'
changed = 0
if OLD_H in text:
    text = text.replace(OLD_H, NEW_H, 1); changed += 1
if OLD_R in text:
    text = text.replace(OLD_R, NEW_R, 1); changed += 1
f.write_text(text, encoding='utf-8')
print('prep: %s header and run line fixed' % rel if changed else 'prep: %s already names itself' % rel)
if PH in text:
    raise SystemExit('prep: the file still carries the placeholder')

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

#!/usr/bin/env python3
"""Round 16923 (w2): round419 opens the controls panel before it touches the interval card."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16923'
T = 'tests/round419.browser.cjs'
PREP = 'scripts/prep-module-16923.py'
SRC = '/tmp/guard419.cjs'
def run(a):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=True).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
with io.open(os.path.join(ROOT, T), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(SRC, encoding='utf-8').read())
print('prep: round419 reveals the controls panel first')
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = [T, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)

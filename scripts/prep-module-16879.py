#!/usr/bin/env python3
"""Round 16879 (w2): the clear-this-day guard pins the app's own sentence."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
T = 'tests/round14839-clear-this-day-takes-one-day.browser.cjs'
PREP = 'scripts/prep-module-16879.py'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
src = io.open('/tmp/guard14839.cjs', encoding='utf-8').read()
cur = io.open(os.path.join(ROOT, T), encoding='utf-8').read()
if cur != src:
    io.open(os.path.join(ROOT, T), 'w', encoding='utf-8', newline=chr(10)).write(src)
    print('prep: the clear-this-day guard pins the app sentence')
else:
    print('prep: the tree already carries the change')
try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))
FILES = [T, PREP]
module = '/tmp/patch-module-16879.py'
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)

#!/usr/bin/env python3
"""Round 16901 (w2): round3304 holds the caption converter's actual rule."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16901'
T = 'tests/round3304-lrc-caption-offset-drop.test.cjs'
PREP = 'scripts/prep-module-16901.py'
SRC = '/tmp/guard3304.cjs'
def run(a):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=True).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
new = io.open(SRC, encoding='utf-8').read()
with io.open(os.path.join(ROOT, T), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(new)
print('prep: round3304 now holds the kept-at-the-start rule')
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

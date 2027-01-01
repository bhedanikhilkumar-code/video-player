#!/usr/bin/env python3
"""Round 16742 (w2): the reset guard seeds a library shape the store accepts."""
import io, os, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '16742'
T = 'tests/round9209-reset-to-default-keeps-what-a-person-made.browser.cjs'
PREP = 'scripts/prep-module-16742.py'
OLD = "  'vp-library.v1': JSON.stringify([{ t: 'Saved video', u: 'https://example.com/v' }]),"
NEW = "  'vp-library.v1': JSON.stringify({ queue: [{ t: 'Saved video', u: 'https://example.com/v' }], favs: [], later: [], hist: [] }),"

def run(a):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=True).stdout

base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
src = io.open(os.path.join(ROOT, T), encoding='utf-8').read()
if 'Round ' + N not in src:
    if OLD not in src:
        sys.exit('prep: the seed line is not in the guard as expected')
    src = src.replace(OLD, NEW, 1)
    src = src.replace('// Round 9209: Reset to default clears the settings and keeps what the person made.',
                      '// Round 9209: Reset to default clears the settings and keeps what the person made.\n//\n// Round ' + N + ' (w2): the seed for vp-library.v1 was a JSON array, and since round 14370 the boot copies an array-shaped\n// library to vp-corrupt-vp-library.v1 and drops the key before any reset is pressed - so this guard was red on a shape the\n// store no longer accepts, not on the reset. The seed is the shape a library really has now; the assertions are unchanged.',
                      1)
    io.open(os.path.join(ROOT, T), 'w', encoding='utf-8', newline=chr(10)).write(src)
    print('prep: the reset guard seeds the library shape the store accepts')
else:
    print('prep: the tree already carries the change')

try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))

FILES = [T, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)

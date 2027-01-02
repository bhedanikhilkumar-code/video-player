#!/usr/bin/env python3
"""Round 16911 (w2): the embedded lyrics panel keeps a line the offset pushes before the start."""
import io, os, subprocess
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16911'
HTML = 'index.html'
GUARD = 'tests/round3305-embedded-lyrics-offset-drop.test.cjs'
PREP = 'scripts/prep-module-16911.py'
GUARD_SRC = '/tmp/guard3305.cjs'
OLD = 'var t0 = (+mm) * 60 + parseFloat(ss.replace(":", ".")) - offMs / 1000; if (t0 >= 0) out.push({ t: t0, x: m[2].trim() }); return ""; });'
NEW = ('var t0 = (+mm) * 60 + parseFloat(ss.replace(":", ".")) - offMs / 1000; /* Round %s (w2): a line the [offset:] '
       'pushes before the start was dropped here, while the caption converter kept it at 00:00 (round 14751) - the same file '
       'lost its first line in the panel and kept it in the captions. The line belongs at the start of playback, so it is kept '
       'there. */ out.push({ t: Math.max(0, t0), x: m[2].trim() }); return ""; });' % N)
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
s = run(['git', 'show', base + ':' + HTML])
if 'Round %s (w2)' % N in s:
    print('prep: the page already carries the change')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: the panel line matches %d times' % s.count(OLD))
    s = s.replace(OLD, NEW, 1)
    with io.open(os.path.join(ROOT, HTML), 'w', encoding='utf-8', newline='') as fh:
        fh.write(s)
    print('prep: the panel keeps the pushed line at 00:00')
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
print('prep: round3305 holds the kept-at-the-start rule')
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = [HTML, GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES, cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('patch ' + module)

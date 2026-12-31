#!/usr/bin/env python3
"""Round 16718 (w2): the remove note is registered once."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = '16718'
G = 'tests/round16718-the-remove-note-is-registered-once.test.cjs'
PREP = 'scripts/prep-module-16718.py'
KEY = 'Nothing to remove - every row is picked, playing or locked.'
A1 = re.compile(r'app-1\.[0-9a-f]{10}\.js')

def run(a):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=True).stdout

base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':index.html']))
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':scripts/bundles.manifest']))
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-1\.[0-9a-f]{10}\.js', f) and f != base1:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a leftover bundle ' + f)

s = run(['git', 'show', base + ':' + base1])
if 'Round ' + N in s:
    cur = base1
    print('prep: the tree already carries the change')
else:
    lines = s.split('\n')
    hits = [i for i, l in enumerate(lines) if l.lstrip().startswith("'" + KEY + "':") or l.lstrip().startswith('"' + KEY + '":')]
    if len(hits) != 2:
        sys.exit('prep: the remove note is registered %d times, expected 2' % len(hits))
    a, b = hits
    if lines[a] != lines[b]:
        sys.exit('prep: the two entries differ, so this is not the duplicate this round removes')
    # one entry stays, with the round's note above it
    lines[b] = '  /* Round ' + N + ' (w2): this sentence was registered twice, one line apart, with the same pair - the\n     second copy is dropped so the table has one entry for one sentence. */'
    s = '\n'.join(lines)
    raw = s.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    html = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace(base1, new)
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(html)
    man = io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), encoding='utf-8').read()
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man.replace(base1, new))
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = A1.search(io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).group(0)
    print('prep: remove-note-registered-once (%s -> %s)' % (base1, cur))

# the guard: keep the one already in the tree, and write it in from here so the commit carries it
_g = io.open('/tmp/guard16718.cjs', encoding='utf-8').read()
io.open(os.path.join(ROOT, G), 'w', encoding='utf-8', newline=chr(10)).write(_g)

try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))

FILES = ['index.html', cur, 'scripts/bundles.manifest', G, PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)

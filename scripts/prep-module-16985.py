#!/usr/bin/env python3
"""Round 16985 (w2): the Note card's Clear-all chip reads a refused write the way the card reads it."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16985'
PREP = 'scripts/prep-module-16985.py'
GUARD = 'tests/round16984-the-note-clear-all-reads-one-failure-one-way.test.cjs'
GUARD_SRC = '/tmp/guard16984.cjs'
SHORT = 'window.toastFail9064(T("Could not save - the browser would not store it. Free some space or allow storage for this site, then try again."));'
LONG = ('/* Round %s (w2): the Note card read one failure two ways - this chip said "Could not save - the browser would not '
        'store it...", while the Note clear beside it has said the app\'s one refusal sentence since round 9813 ("Could not save: '
        'browser storage is full or blocked. Your latest changes may be lost - export a backup."). One failure, one card, one '
        'sentence. */ window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup."));') % N
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', run(['git', 'show', base + ':index.html']))
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':index.html']))
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(run(['git', 'show', base + ':scripts/bundles.manifest']))
page = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
s = run(['git', 'show', base + ':' + base1])
if 'Round %s (w2)' % N in s:
    cur = base1
    print('prep: the tree already carries the change')
else:
    i = s.index('Round 9322')
    j = s.index(SHORT, i)
    raw = (s[:j] + LONG + s[j + len(SHORT):]).encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    for f in ('index.html', 'scripts/bundles.manifest'):
        p2 = os.path.join(ROOT, f)
        t = io.open(p2, encoding='utf-8').read().replace(base1, new)
        with io.open(p2, 'w', encoding='utf-8', newline='') as fh: fh.write(t)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = new
    print('prep: the Clear-all chip says the card\'s one sentence (%s -> %s)' % (base1, cur))
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = ['index.html', cur, 'scripts/bundles.manifest', GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)

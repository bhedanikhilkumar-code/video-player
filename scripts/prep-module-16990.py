#!/usr/bin/env python3
"""Round 16990 (w2): the Note card speaks the app's one refusal sentence on every path."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16990'
PREP = 'scripts/prep-module-16990.py'
GUARD = 'tests/round16987-the-note-cards-refusals-read-one-way.test.cjs'
GUARD_SRC = '/tmp/guard16987.cjs'
SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.'
LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.'
IDENTS = ('noteImportMsg11339', 'okKeptNotes11339', 'okNoteMoments11521')
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
def rewrite(path, old, new):
    t = io.open(path, encoding='utf-8').read()
    with io.open(path, 'w', encoding='utf-8', newline='') as fh:
        fh.write(t.replace(old, new))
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
    for ident in IDENTS:
        i = s.index(ident)
        j = s.index(SHORT, i)
        if j - i > 900:
            sys.exit('prep: the sentence after %s is %d chars away' % (ident, j - i))
        s = s[:j] + LONG + s[j + len(SHORT):]
    s = s.replace('Round 16985 (w2): the Note card read one failure two ways',
                  'Round %s (w2): the Note card speaks one refusal sentence on every path now - the import line, the\n       // kept-notes toast and the note-moments toast said the older, shorter wording until this round. Round 16985\n       // fixed the Clear-all chip. (16985 note) the Note card read one failure two ways' % N, 1)
    raw = s.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    rewrite(os.path.join(ROOT, 'index.html'), base1, new)
    rewrite(os.path.join(ROOT, 'scripts/bundles.manifest'), base1, new)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = new
    print('prep: the Note card says one sentence (%s -> %s)' % (base1, cur))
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

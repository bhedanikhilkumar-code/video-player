#!/usr/bin/env python3
"""Round 17001 (w2): the Note card speaks the app's one refusal sentence on every path."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17001'
PREP = 'scripts/prep-module-17001.py'
GUARD = 'tests/round16993-the-playlist-cards-read-one-refusal.test.cjs'
GUARD_SRC = '/tmp/guard16993.cjs'
SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.'
LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.'
ELS = ['lcMsg', 'mxMsg', 'rtMsg', 'lwMsg', 'wvMsg', 'duMsg', 'arMsg', 'ssMsg', 'mpMsg', 'pkMsg', 'spMsg', 'dueMsg', 'wpMsg', 'rdMsg']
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
fam_left = [m.start() for m in re.finditer(re.escape(SHORT), s)
            if ('plSay(' in s[max(0, m.start() - 260):m.start()])
            or any(("'" + e + "'") in s[max(0, m.start() - 260):m.start()] or ('"' + e + '"') in s[max(0, m.start() - 260):m.start()] for e in ELS)]
if not fam_left:
    cur = base1
    print('prep: the tree already carries the change')
else:
    out = []; last = 0; replaced = 0
    for m in re.finditer(re.escape(SHORT), s):
        pre = s[max(0, m.start() - 260):m.start()]
        fam = ('plSay(' in pre) or any(("'" + e + "'") in pre or ('"' + e + '"') in pre for e in ELS)
        if fam:
            out.append(s[last:m.start()]); out.append(LONG); last = m.end(); replaced += 1
    out.append(s[last:])
    s = ''.join(out)
    print('prep: %d playlist-family sites take the app sentence' % replaced)

    raw = s.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    rewrite(os.path.join(ROOT, 'index.html'), base1, new)
    rewrite(os.path.join(ROOT, 'scripts/bundles.manifest'), base1, new)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = new
    print('prep: the playlist family says the app sentence (%s -> %s)' % (base1, cur))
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

#!/usr/bin/env python3
"""Round 17022 (w2): the whole app speaks the one refusal sentence, and the stale table row goes."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17022'
PREP = 'scripts/prep-module-17022.py'
GUARD = 'tests/round17022-the-whole-app-speaks-one-refusal.test.cjs'
GUARD_SRC = '/tmp/guard17022.cjs'
SHORT = 'Could not save - the browser would not store it. Free some space or allow storage for this site, then try again.'
LONG = 'Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
page0 = run(['git', 'show', base + ':index.html'])
man0 = run(['git', 'show', base + ':scripts/bundles.manifest'])
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0)
page, man = page0, man0
page_sites = page.count(SHORT)
page = page.replace(SHORT, LONG)
print('prep: %d site(s) in index.html take the app sentence' % page_sites)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
named = sorted(set(re.findall(r'app-[0-9]\.[0-9a-f]{10}\.js', page0)))
new_names, gone, touched = [], [], []
for name in named:
    s = run(['git', 'show', base + ':' + name])
    before = s
    if name.startswith('app-1.'):
        row = re.compile('\n[ \\t]*"' + re.escape(SHORT) + '":\\s*\\[[^\\]]*\\],')
        s, removed = row.subn('', s, count=1)
        print('prep: removed %d stale translation row(s) from ' % removed + name)
    sites = s.count(SHORT)
    s = s.replace(SHORT, LONG)
    if s != before:
        print('prep: %d site(s) in %s take the app sentence' % (sites, name))
        raw = s.encode('utf-8')
        new = name.split('.')[0] + '.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
        open(os.path.join(ROOT, new), 'wb').write(raw)
        subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
        new_names.append(new); gone.append(name); touched.append(new)
        page = page.replace(name, new); man = man.replace(name, new)
    else:
        print('prep: %s already carries the sentence' % name)
        new_names.append(name)
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man)
for name in gone:
    p = os.path.join(ROOT, name)
    if os.path.exists(p):
        os.remove(p)
with io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)) as fh:
    fh.write(io.open(GUARD_SRC, encoding='utf-8').read())
_self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
if _self != _dst:
    io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
FILES = ['index.html'] + touched + ['scripts/bundles.manifest', GUARD, 'package.json', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + gone, cwd=ROOT, check=True)
subprocess.run(['rm', '-rf', os.path.join(ROOT, 'tests/fixtures/__pycache__')], check=False)
subprocess.run(['chmod', '-R', 'a-w', os.path.join(ROOT, 'tests/fixtures')], check=False)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + ' '.join(gone))
print('patch ' + module)

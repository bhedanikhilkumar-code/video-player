#!/usr/bin/env python3
"""Round 17084 (w2): the downloader's four refusals say the app's one sentence, and the whole-app guard holds the truncated form too."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17084'
PREP = 'scripts/prep-module-17084.py'
GUARD = 'tests/round17022-the-whole-app-speaks-one-refusal.test.cjs'
TRUNC = 'T("Could not save: browser storage is full or blocked.")'
LONG = 'T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
page0 = run(['git', 'show', base + ':index.html'])
man0 = run(['git', 'show', base + ':scripts/bundles.manifest'])
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page0:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
named = sorted(set(re.findall(r'app-[0-9]\.[0-9a-f]{10}\.js', page0)))
touched, gone = [], []
page, man = page0, man0
for name in named:
    s = run(['git', 'show', base + ':' + name])
    # the restore-point card's generic branch says the same sentence in single quotes, beside two specific reasons of its
    # own (a full restore-point list, a browser blocking site data) that stay as they are - the generic one is the app's.
    ONE = ":T('Could not save: browser storage is full or blocked.');"
    n = s.count(TRUNC) + s.count(ONE)
    if not n:
        continue
    s = s.replace(TRUNC, LONG).replace(ONE, ":T('Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.');")
    raw = s.encode('utf-8')
    cur = name.split('.')[0] + '.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    if os.path.exists(os.path.join(ROOT, name)):
        os.remove(os.path.join(ROOT, name))
    page = page.replace(name, cur); man = man.replace(name, cur)
    touched.append(cur); gone.append(name)
    print('prep: %d truncated refusal(s) in %s take the app sentence' % (n, name))
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man)
if not touched:
    print('prep: no bundle carries the truncated form'); touched = []
# the guard learns the truncated form
g = io.open(os.path.join(ROOT, GUARD), encoding='utf-8').read()
if 'TRUNC17084' not in g:
    old = "const row = /\"Could not save - the browser would not store it[^\"]*\":\\s*\\[/.test(files.map(([, s]) => s).join('\\n'));"
    assert old in g, 'the guard row check is not where it was'
    g = g.replace(old, old + """
// Round 17084 (w2): the downloader kept a truncated form of the same sentence in four places - "Could not save: browser
// storage is full or blocked." with no word about the changes or the backup - so the sweep's "one sentence" was one
// sentence and a half. The truncated form is refused here too, on the code form only.
const TRUNC17084 = /(T\\(|toastFail\\w*\\()\\s*["']Could not save: browser storage is full or blocked\\.["']/g;
let trunc = 0;
const truncWhere = [];
for (const [name, src] of files) {
  const hits = (src.match(new RegExp(TRUNC17084.source, 'g')) || []).length;
  if (hits) { trunc += hits; truncWhere.push(name + ' (' + hits + ')'); }
}
assert.equal(trunc, 0, 'no code path says the truncated refusal without the rest (' + trunc + ' left in ' + truncWhere.join(', ') + ')');""")
    io.open(os.path.join(ROOT, GUARD), 'w', encoding='utf-8', newline=chr(10)).write(g)
    print('prep: the whole-app guard refuses the truncated form too')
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

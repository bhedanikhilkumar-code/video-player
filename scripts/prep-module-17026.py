#!/usr/bin/env python3
"""Round 17026 (w2): a refused moment addition is not shown as saved and does not land on a later save."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17026'
PREP = 'scripts/prep-module-17026.py'
GUARD = 'tests/round17026-a-refused-moment-addition-does-not-land-later.browser.cjs'
GUARD_SRC = '/tmp/guard17026.cjs'
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
base = os.environ.get('VP_BASE') or run(['git', 'rev-parse', 'HEAD']).strip()
page0 = run(['git', 'show', base + ':index.html'])
man0 = run(['git', 'show', base + ':scripts/bundles.manifest'])
named = re.findall(r'app-1\.[0-9a-f]{10}\.js', page0)
if len(named) != 1:
    sys.exit('prep: the base page names %d app-1 bundles' % len(named))
base1 = named[0]
io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0)
io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0)
for f in sorted(os.listdir(ROOT)):
    if re.fullmatch(r'app-\d\.[0-9a-f]{10}\.js', f) and ('"%s"' % f) not in page0:
        os.remove(os.path.join(ROOT, f)); print('prep: swept a stray bundle ' + f)
s = run(['git', 'show', base + ':' + base1])
if 'marksSnapPre17026' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    anchor = "      var id = curId, arr = marks[id] = marks[id] || [], have = {}, add = [], left = 30 - arr.length;"
    assert s.count(anchor) == 1, 'the press anchor is not unique'
    s = s.replace(anchor, anchor + """
      /* Round 17026 (w2): the press added the moments to memory, showed them in the list and only then read the write -
         so a refusal was announced over a list that already carried them, and the next save that got through stored
         them too, counted as "already in the list". The copy below is what the list, the store and the sentence fall
         back to when the device refuses. */
      var marksSnapPre17026 = JSON.parse(JSON.stringify(marks));""")
    old = """      var okNoteMoments11521 = marksSave(); renderMarks();"""
    assert s.count(old) == 1, 'the save line is not unique'
    s = s.replace(old, old + """
      if (okNoteMoments11521 === false) { marks = marksSnapPre17026; renderMarks(); }""")
    old2 = """      if (okNoteMoments11521 === false) { window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")); return; }"""
    assert s.count(old2) == 1, 'the refusal branch is not unique'
    s = s.replace(old2, """      if (okNoteMoments11521 === false) { window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup.")); return; }""")
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    page = page0.replace(base1, cur); man = man0.replace(base1, cur)
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page)
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man)
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: app-1 now rolls the list back on a refused moment save (' + cur + ')')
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

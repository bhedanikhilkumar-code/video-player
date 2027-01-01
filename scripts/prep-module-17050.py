#!/usr/bin/env python3
"""Round 17050 (w2): a forget the device refused is not called done, and is not carried out later."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17050'
PREP = 'scripts/prep-module-17050.py'
GUARD = 'tests/round17050-a-refused-split-is-not-called-added.browser.cjs'
GUARD_SRC = '/tmp/guard17050.cjs'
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
if 'okSplitMarks17050' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    a1 = """      arr.sort(function (a, b) { return a.t - b.t; });
      marksSave(); renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks();
      var vid = curId;"""
    assert s.count(a1) == 1, 'the split save block is not unique'
    s = s.replace(a1, """      arr.sort(function (a, b) { return a.t - b.t; });
      /* Round 17050 (w2): this press called the save and dropped its answer - measured with vp-marks.v1 refusing, "Added 2
         part markers - press Alt+Z to undo" went up over a store that held nothing, the list showed the two markers, and
         the Undo offered to take back markers that were never saved. The note -> moments press next door learned this in
         17026: read the save, put the list back when the device refuses, and say the refusal instead of the claim. */
      if (marksSave() === false) {
        if (snap.length) marks[curId] = snap; else delete marks[curId];
        renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks();
        window.toastFail9064(T("Could not save: browser storage is full or blocked. Your latest changes may be lost - export a backup."));
        return;
      }
      renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks();
      var vid = curId;""")
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0.replace(base1, cur))
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0.replace(base1, cur))
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: the split press reads its save (' + cur + ')')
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

#!/usr/bin/env python3
"""Round 17042 (w2): a forget the device refused is not called done, and is not carried out later."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17042'
PREP = 'scripts/prep-module-17042.py'
GUARD = 'tests/round17042-a-refused-forget-is-not-called-done.browser.cjs'
GUARD_SRC = '/tmp/guard17042.cjs'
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
if 'okForgetMarks17042' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    a1 = """      if (marks[id]) { delete marks[id]; marksSave(); renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks(); }"""
    assert s.count(a1) == 1, 'the moments line is not unique'
    s = s.replace(a1, """      /* Round 17042 (w2): these two saves were the only ones in this path that were never asked - a refused moments or
         note write was forgotten in memory while the store kept it, the chip said "Forgot everything about this video",
         and the next save that landed dropped it with no sentence at all. Both are read now, and what the device refused
         to drop is put back, so a refused forget forgets nothing. */
      if (marks[id]) { delete marks[id]; var okForgetMarks17042 = marksSave(); if (okForgetMarks17042 === false) { okAll8242 = false; if (snapMarks) marks[id] = snapMarks; } renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks(); }""")
    a2 = """      if (snapNote !== null) { delete notes[id]; notesSave(); if (typeof renderNotes === "function") renderNotes(); }"""
    assert s.count(a2) == 1, 'the note line is not unique'
    s = s.replace(a2, """      if (snapNote !== null) { delete notes[id]; var okForgetNote17042 = notesSave(); if (okForgetNote17042 === false) { okAll8242 = false; notes[id] = snapNote; } if (typeof renderNotes === "function") renderNotes(); }""")
    a3 = """        if (snapMarks) marks[id] = snapMarks; marksSave(); renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks();
        if (snapNote !== null) notes[id] = snapNote; notesSave(); if (typeof renderNotes === "function") renderNotes();"""
    assert s.count(a3) == 1, 'the undo lines are not unique'
    s = s.replace(a3, """        if (snapMarks) { marks[id] = snapMarks; if (marksSave() === false) ok13057 = false; } renderMarks(); if (window.__vpSeekMarks) window.__vpSeekMarks();
        if (snapNote !== null) { notes[id] = snapNote; if (notesSave() === false) ok13057 = false; } if (typeof renderNotes === "function") renderNotes();""")
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0.replace(base1, cur))
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0.replace(base1, cur))
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: the forget reads its moments and note saves (' + cur + ')')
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

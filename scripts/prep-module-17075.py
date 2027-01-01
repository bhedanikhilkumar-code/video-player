#!/usr/bin/env python3
"""Round 17075 (w2): the quality chip shows the quality the store holds."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17075'
PREP = 'scripts/prep-module-17075.py'
GUARD = 'tests/round17072-the-quality-chip-shows-the-stored-quality.browser.cjs'
GUARD_SRC = '/tmp/guard17075.cjs'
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
A = 'send("setPlaybackQuality", [q.value]); markActive(qualityChips, q.value); prefs.quality = q.value; savePrefs();'
B = 'toast(T("Quality: {q}").replace("{q}", q.label));'
if 'qKept17075' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    assert s.count(A) == 1 and s.count(B) == 1, 'the quality chip handler is not unique'
    s = s.replace(A, '''send("setPlaybackQuality", [q.value]); prefs.quality = q.value; savePrefs();
      /* Round 17075 (w2): the chip was marked and the sentence written before the save, so a refused prefs write left the
         chip and "Quality: ..." naming a quality the store never took. savePrefs puts the stored value back; the chip and
         the sentence read prefs.quality now, and savePrefs still says the refusal. */
      markActive(qualityChips, prefs.quality);
      var qKept17075 = q; QUALITIES.forEach(function (x) { if (x.value === prefs.quality) qKept17075 = x; });''')
    s = s.replace(B, 'toast(T("Quality: {q}").replace("{q}", qKept17075.label));')
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0.replace(base1, cur))
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0.replace(base1, cur))
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: the quality chip paints the store (' + cur + ')')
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

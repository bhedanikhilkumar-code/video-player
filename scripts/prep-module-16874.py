#!/usr/bin/env python3
"""Round 16874 (w2): two position undos take their write's verdict."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '16874'
PREP = 'scripts/prep-module-16874.py'
HUNKS = [
 ('var ok13105a = true; try { var rawUndoU = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawUndoU && Array.isArray(rawUndoU.hist)) { rawUndoU.hist.forEach(function (x) { if (x && x.id === item.id) x.t = had; }); localStorage.setItem(LIB_KEY, JSON.stringify(rawUndoU)); } } catch (eUndoU) { ok13105a = false; }',
  'try { var rawUndoU = JSON.parse(localStorage.getItem(LIB_KEY) || "null"); if (rawUndoU && Array.isArray(rawUndoU.hist)) { rawUndoU.hist.forEach(function (x) { if (x && x.id === item.id) x.t = had; }); localStorage.setItem(LIB_KEY, JSON.stringify(rawUndoU)); } } catch (eUndoU) {}'),
 ('if (frP.gone) window.__vpResumeRestore(frP.res); return window.__vpUndoVerdict13105(ok13105a); }, T("Position restored"))',
  'if (frP.gone) window.__vpResumeRestore(frP.res); }, T("Position restored"))'),
 ('var ok13105b = true; try { var rawBackU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); if (rawBackU && Array.isArray(rawBackU.hist)) { rawBackU.hist.forEach(function (xBU) { if (xBU && xBU.id === item.id) xBU.t = hadSo; }); localStorage.setItem("vp-library.v1", JSON.stringify(rawBackU)); } } catch (eBackU) { ok13105b = false; }',
  'try { var rawBackU = JSON.parse(localStorage.getItem("vp-library.v1") || "null"); if (rawBackU && Array.isArray(rawBackU.hist)) { rawBackU.hist.forEach(function (xBU) { if (xBU && xBU.id === item.id) xBU.t = hadSo; }); localStorage.setItem("vp-library.v1", JSON.stringify(rawBackU)); } } catch (eBackU) {}'),
 ('renderLib(); if (typeof renderContinue === "function") renderContinue(); return window.__vpUndoVerdict13105(ok13105b);\n        }, T("Position restored"))',
  'renderLib(); if (typeof renderContinue === "function") renderContinue();\n        }, T("Position restored"))'),
]
def run(a, check=True):
    return subprocess.run(a, cwd=ROOT, capture_output=True, text=True, check=check).stdout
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
if 'ok13105a' in s:
    cur = base1
    print('prep: the tree already carries the change')
else:
    for new, old in HUNKS:
        if old not in s:
            sys.exit('prep: a site is not in the bundle as expected: ' + old[:70])
        s = s.replace(old, new, 1)
    s = s.replace('function undoVerdict13105(ok) {',
                  '/* Round ' + N + ' (w2): two position undos wrote the saved position straight into the store and then let the\n     wrapper print its done sentence, so a refused write said "Position restored" over a refusal. Both take the write\'s\n     verdict and hand it to the one helper now. */\n  function undoVerdict13105(ok) {', 1)
    raw = s.encode('utf-8')
    new = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, new), 'wb').write(raw)
    if new != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    _h = io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read().replace(base1, new)
    with io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='') as _fh: _fh.write(_h)
    _m = io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), encoding='utf-8').read().replace(base1, new)
    with io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='') as _fm: _fm.write(_m)
    subprocess.run(['node', '--check', os.path.join(ROOT, new)], cwd=ROOT, check=True)
    cur = re.search(r'app-1\.[0-9a-f]{10}\.js', io.open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read()).group(0)
    print('prep: two position undos take the verdict (%s -> %s)' % (base1, cur))
try:
    _self = os.path.abspath(__file__); _dst = os.path.join(ROOT, PREP)
    if _self != _dst:
        io.open(_dst, 'w', encoding='utf-8', newline=chr(10)).write(io.open(_self, encoding='utf-8').read())
except Exception as e:
    print('prep: could not write itself into the tree: ' + str(e))
FILES = ['index.html', cur, 'scripts/bundles.manifest', PREP]
module = '/tmp/patch-module-%s.py' % N
subprocess.run(['python3', 'scripts/mkpatch.py', module, base] + FILES + [base1], cwd=ROOT, check=True)
print('base ' + base)
print('files ' + ' '.join(FILES))
print('delete ' + base1)
print('patch ' + module)

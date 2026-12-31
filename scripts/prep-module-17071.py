#!/usr/bin/env python3
"""Round 17071 (w2): every speed writer paints the speed the store holds, not the one it asked for."""
import hashlib, io, os, re, subprocess, sys
ROOT = os.path.abspath(os.environ.get('VP_REPO') or os.getcwd())
N = os.environ.get('VP_ROUND_NUMBER') or '17071'
PREP = 'scripts/prep-module-17071.py'
GUARD = 'tests/round17071-the-speed-chip-shows-the-stored-speed.browser.cjs'
GUARD_SRC = '/tmp/guard17071.cjs'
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
HUNKS = [
 ("prefs.speed = data.info; savePrefs(); markActive(speedChips, String(data.info));",
  "prefs.speed = data.info; savePrefs(); markActive(speedChips, String(prefs.speed));"),
 ("prefs.speed = vmSpeed12477; savePrefs(); markActive(speedChips, String(vmSpeed12477));",
  "prefs.speed = vmSpeed12477; savePrefs(); markActive(speedChips, String(prefs.speed));"),
 ("prefs.speed = n; savePrefs(); send(\"setPlaybackRate\", [n]); markActive(speedChips, String(n));",
  "prefs.speed = n; savePrefs(); send(\"setPlaybackRate\", [n]); markActive(speedChips, String(prefs.speed));"),
 ("prefs.speed = target; savePrefs(); send(\"setPlaybackRate\", [target]); markActive(speedChips, String(target)); }",
  "prefs.speed = target; savePrefs(); send(\"setPlaybackRate\", [target]); markActive(speedChips, String(prefs.speed)); }"),
 ("toast(T(\"Speed \") + target + \"x\");",
  "toast(T(\"Speed \") + prefs.speed + \"x\");"),
 ("prefs.speed = next401; savePrefs(); send(\"setPlaybackRate\", [next401]); markActive(speedChips, String(next401));",
  "prefs.speed = next401; savePrefs(); send(\"setPlaybackRate\", [next401]); markActive(speedChips, String(prefs.speed));"),
 ("toast(T(\"Speed\") + \": \" + next401 + \"x\");",
  "toast(T(\"Speed\") + \": \" + prefs.speed + \"x\");"),
 ("prefs.speed = v409; savePrefs(); send(\"setPlaybackRate\", [v409]); markActive(speedChips, String(v409));",
  "prefs.speed = v409; savePrefs(); send(\"setPlaybackRate\", [v409]); markActive(speedChips, String(prefs.speed));"),
 ("toast(T(\"Playing at {n}x from the shared link.\").replace(\"{n}\", v409));",
  "toast(T(\"Playing at {n}x from the shared link.\").replace(\"{n}\", prefs.speed));"),
]
if 'Round 17071 (w2)' in s:
    print('prep: the tree already carries the change'); cur = base1
else:
    for old, new in HUNKS:
        assert s.count(old) == 1, 'hunk is not unique: ' + old[:70]
        s = s.replace(old, new)
    s = s.replace("  function vpCardSpeed(s) {", "  /* Round 17071 (w2): savePrefs puts the stored value back when the device refuses a write, and every speed writer\n     painted the number it had asked for instead - measured with vp-prefs.v1 refusing: the 1.5 chip went on, the store\n     stayed at 1, and the player showed a pace the device had just refused to remember. Every writer paints prefs.speed\n     after its save now, so the chip is the store's answer and the refusal sentence is still said by savePrefs. */\n  function vpCardSpeed(s) {", 1)
    raw = s.encode('utf-8')
    cur = 'app-1.%s.js' % hashlib.sha1(raw).hexdigest()[:10]
    open(os.path.join(ROOT, cur), 'wb').write(raw)
    if cur != base1 and os.path.exists(os.path.join(ROOT, base1)):
        os.remove(os.path.join(ROOT, base1))
    io.open(os.path.join(ROOT, 'index.html'), 'w', encoding='utf-8', newline='').write(page0.replace(base1, cur))
    io.open(os.path.join(ROOT, 'scripts/bundles.manifest'), 'w', encoding='utf-8', newline='').write(man0.replace(base1, cur))
    subprocess.run(['node', '--check', os.path.join(ROOT, cur)], cwd=ROOT, check=True)
    print('prep: the speed writers paint the store (' + cur + ')')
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

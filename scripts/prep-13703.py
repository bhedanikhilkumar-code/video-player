#!/usr/bin/env python3
"""Round 13703 (w15): a stored cap the picker cannot show comes back as the nearest one it can.

The boot loader accepted a stored histCap395 only when it was one of 20/50/100/200 and otherwise left prefs at its default of 20,
so a store that asked for 400 history rows was served the fewest the page can show. savePrefs writes the whole prefs object, and
the app saves during boot, so the store's 400 became 20 before the person touched anything. The value is now clamped at read time
to the smallest cap the picker offers that is at least what was stored, and to the largest when the stored one is above the range:
never fewer rows than asked for, never a value the picker cannot show.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13703-a-stored-cap-comes-back-nearest.browser.cjs'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13703.py', 'scripts/patch-13703.py', 'scripts/land-13703.sh'

CAP_LOAD = "if ([20, 50, 100, 200].indexOf(saved.histCap395) >= 0) prefs.histCap395 = saved.histCap395;"
NEW_LOAD = ("/* Round 13703 (w15): a stored cap outside 20/50/100/200 was dropped here for the default 20, so a store that asked for\n"
            "   400 history rows came back as the fewest the page can show. savePrefs writes the whole prefs object and the app saves\n"
            "   during boot, so that 20 was written over the stored 400 before anyone touched the page. The stored number is now\n"
            "   clamped to the smallest cap the picker offers that is at least what was stored, and to the largest when it is above\n"
            "   the range: never fewer rows than asked for, never a value the picker cannot show. */\n"
            "if (typeof saved.histCap395 === \"number\" && isFinite(saved.histCap395)) { var vpCapSet395 = [20, 50, 100, 200], vpCapWant395 = saved.histCap395, vpCapIdx395 = 0; while (vpCapIdx395 < vpCapSet395.length && vpCapSet395[vpCapIdx395] < vpCapWant395) vpCapIdx395++; prefs.histCap395 = vpCapIdx395 < vpCapSet395.length ? vpCapSet395[vpCapIdx395] : vpCapSet395[vpCapSet395.length - 1]; }")

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
# the tree's own index.html may already name the round's bundle, when the landing runs this prep twice on one worktree
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle:
        continue
    if subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
if 'Round 13703' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    if s.count(CAP_LOAD) != 1:
        raise SystemExit('prep: the cap loader anchor is in the bundle %d times, expected 1' % s.count(CAP_LOAD))
    s = s.replace(CAP_LOAD, NEW_LOAD, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: the stored cap is clamped at read time, in ' + base_bundle)
    r = subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, capture_output=True, text=True)
    if r.returncode != 0:
        raise SystemExit('prep: vp-relink failed (%d): %s' % (r.returncode, (r.stderr or r.stdout or '').strip()[:400]))
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _p = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
    print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = "| 13703 | w15 | 2026-12-23 | Round 13703 (w15): a stored cap comes back as the nearest one the picker offers |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13703 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13703 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13703' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13703.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13703')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
cnt = len([l for l in note.split('\n') if l.startswith('## ')])
idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(cnt) + m.group(2), idx)
if idx2 != idx:
    open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
print('prep: lane note row says %d sections' % cnt)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
# Round 13703: the relink retires the bundle it replaces, and a deletion the module never declares is audited line by line
# (78,839 lines of a 12 MB bundle, no verdict). mkpatch writes the "absent" pair when it is handed the delete target.
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)

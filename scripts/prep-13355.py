#!/usr/bin/env python3
"""Round 13355 (w15): a length sort on Favourites rebuilds the favourites list and nothing else.

Measured on 300 favourites with 200 rows in History, 40 in Watch later and 50 in the queue: one tap on the favourites length
chip built 31 rows in Favourites, 202 in History, 31 in Watch later and 50 in the queue. The sort is shared by Watch later and
Favourites, so the list to repaint is a parameter now and a caller that passes none keeps the old behaviour; the favourites
caller passes the favourites-only repaint that 13336 added.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13355-a-favourites-length-sort-does-not-rebuild-the-other-lists.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13355.py', 'scripts/patch-13355.py', 'scripts/land-13355.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

OLD_HEAD = '  function sortLen292Do(arr, setArr, resetView, dirShort, doneMsg, restored, onUndo, countMsg) {'
NEW_HEAD = '  /* Round 13355 (w15): this sort repaints every list, because it ends in renderLib(). Measured on 300 favourites with 200 rows\n     in History, 31 in Watch later and 50 in the queue, one tap on the favourites length chip built 31 rows in Favourites, 202\n     in History, 31 in Watch later and 50 in the queue - the same four-list repaint the A to Z chip had before 13336. The sort\n     is shared by Watch later and Favourites, so the list to repaint is now a parameter and a caller that passes none keeps the\n     old behaviour. */\n  function sortLen292Do(arr, setArr, resetView, dirShort, doneMsg, restored, onUndo, countMsg, repaintOnly) {\n    var repaint292 = (typeof repaintOnly === "function") ? repaintOnly : renderLib;'
OLD_A = '    setArr(known.concat(unknown)); var okLib7445_4 = saveLib(); renderLib();'
NEW_A = '    setArr(known.concat(unknown)); var okLib7445_4 = saveLib(); repaint292();'
OLD_B = 'toastUndo(T(doneMsg), function () { setArr(snap); saveLib(); renderLib(); if (typeof onUndo === "function") onUndo(); }, T(restored));'
NEW_B = 'toastUndo(T(doneMsg), function () { setArr(snap); saveLib(); repaint292(); if (typeof onUndo === "function") onUndo(); }, T(restored));'
OLD_C = '"Need at least 2 favourites with known lengths to sort.");'
NEW_C = '"Need at least 2 favourites with known lengths to sort.", renderFavsOnly13336);'

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
# an untracked bundle a previous prep left behind survives git reset, and vp-relink refuses to run while one is in the tree
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle:
        continue
    tracked = subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0
    if tracked:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
cur_bundle = BUNDLE_RE.search(cur_html).group(0)
if 'Round 13355' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, what in ((OLD_HEAD, 'sortLen292Do signature'), (OLD_A, 'the sort repaint'), (OLD_B, 'the undo repaint'), (OLD_C, 'the favourites call site')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in the bundle %d times, expected 1' % (what, s.count(old)))
    s = s.replace(OLD_HEAD, NEW_HEAD, 1).replace(OLD_A, NEW_A, 1).replace(OLD_B, NEW_B, 1).replace(OLD_C, NEW_C, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: a favourites length sort rebuilds only the favourites list, in ' + base_bundle)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

base_pkg = json.loads(run(['git', 'show', 'HEAD:package.json']))
major, minor, _patch = (int(x) for x in re.findall(r'\d+', base_pkg['version'])[:3])
version = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
pkg_text = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % version not in pkg_text:
    pkg_text = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + version + m.group(2), pkg_text, count=1)
    json.loads(pkg_text)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg_text)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(version) <= key(base_pkg['version']):
    raise SystemExit('prep: %s is not ahead of the base %s' % (version, base_pkg['version']))
print('prep: package.json carries %s, one step above the base %s' % (version, base_pkg['version']))

ROW = '| 13355 | w15 | 2026-12-22 | Round 13355 (w15): a favourites length sort rebuilds only the favourites list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13355 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13355 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13355' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13355.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13355')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13355' in note:
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', GUARD, NOTE, INDEX, NUMBERS, PKG, PREP, PATCH, LAND]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree')
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)

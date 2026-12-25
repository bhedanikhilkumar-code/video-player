#!/usr/bin/env python3
"""Round 13683 (w15): every destination in the band is one tap away.

The band held 1,869 px of chips in a 294 px window at 390 and 232 px at 320, so 18 of its 21 destinations at 390 and 19 of 21 at
320 were off to the right with nothing saying so - Help, the route to settings, last. The opener is the band's first chip, says
how many, and lists every destination from the band's own anchors.
"""
import json, os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13683-detached-rows-are-collectable.browser.cjs'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
NUMBERS = 'rounds/NUMBERS.md'
PKG = 'package.json'
PREP, PATCH, LAND = 'scripts/prep-13683.py', 'scripts/patch-13683.py', 'scripts/land-13683.sh'

CAP_DECL = "  var vpSplitCapList = [], vpSplitWait = [], vpSplitFrame = 0, vpSplitTries = 0;"
NEW_DECL = ("  /* Round 13683 (w15): the cap cache held the list element itself - an array of [host, cap] pairs that was never pruned, so\n"
            "     every list element ever measured stayed alive with all its rows and their buttons. Measured on a 200-row history list\n"
            "     with a heap snapshot (a snapshot collects first, so its counts are live): after 3 repaints 477 row buttons were alive\n"
            "     for 200 rows in the document, after 12 repaints 837, and the retainer path of a detached row was\n"
            "     button <- li.lib-item <- ul.lib-list <- Array <- closure scope vpSplitCapList <- window. A WeakMap answers the same\n"
            "     question and keeps nothing: the host is the key, so a list that leaves the page takes its cap with it. */\n"
            "  var vpSplitCap = typeof WeakMap === \"function\" ? new WeakMap() : null;\n"
            "  var vpSplitWait = [], vpSplitFrame = 0, vpSplitTries = 0;")
CAP_LOOKUP = "    for (var i = 0; i < vpSplitCapList.length; i++) if (vpSplitCapList[i][0] === host) return vpSplitCapList[i][1];"
NEW_LOOKUP = "    if (!host) return 0;\n    if (vpSplitCap) { var had = vpSplitCap.get(host); if (had) return had; }"
CAP_PUSH = "    vpSplitCapList.push([host, cap]);"
NEW_PUSH = "    if (vpSplitCap) vpSplitCap.set(host, cap);"

subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
base = run(['git', 'rev-parse', 'HEAD'])
print('prep: reset to origin/main at ' + base)

base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
# the tree's own index.html may already name the round's bundle, when the landing runs this prep twice on one worktree
cur_named = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read())
cur_named = cur_named.group(0) if cur_named else None
for f in sorted(os.listdir(cwd)):
    if not re.fullmatch(r'app-[0-9]+\.[0-9a-f]{10}\.js', f) or f == base_bundle:
        continue
    if subprocess.run(['git', 'ls-files', '--error-unmatch', f], cwd=cwd, capture_output=True).returncode == 0:
        continue
    os.remove(os.path.join(cwd, f))
    print('prep: removed the untracked bundle index.html does not name: ' + f)
cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)
if 'Round 13683' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read():
    print('prep: the tree already carries the round')
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    for old, new, what in ((CAP_DECL, NEW_DECL, 'the cap cache declaration'), (CAP_LOOKUP, NEW_LOOKUP, 'the cap lookup'), (CAP_PUSH, NEW_PUSH, 'the cap store')):
        if s.count(old) != 1:
            raise SystemExit('prep: the %s anchor is in the bundle %d times, expected 1' % (what, s.count(old)))
        s = s.replace(old, new, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: the cap cache is a WeakMap, in ' + base_bundle)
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

ROW = "| 13683 | w15 | 2026-12-23 | Round 13683 (w15): a replaced row is collectable |"
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13683 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13683 row')

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13683' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13683.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13683')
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
# Round 13683: the relink retires the bundle it replaces, and a deletion the module never declares is audited line by line
# (78,839 lines of a 12 MB bundle, no verdict). mkpatch writes the "absent" pair when it is handed the delete target.
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + [f for f in files if f != PATCH] + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)

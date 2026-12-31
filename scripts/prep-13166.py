#!/usr/bin/env python3
"""Round 13166 (w15): re-apply the cascade fix onto the tree it is given and print the plan land.py's --prep reads.

The list cascade restarted its animation by reading `ul.offsetHeight` - a deliberate synchronous layout of a library list,
once per fill, measured at 269 ms of a boot's 1,537 ms of script-forced style recalculation at 10,000 favourites. The
animation is cancelled by taking the class off and restarted when it goes back on, so the class goes back on in the next
frame instead of after a forced reflow. The guard proves both halves: no read of a UL's offsetHeight during a fill, and a
fresh vpCascadeIn animation on the rows that settles at opacity 1.
"""
import os, re, subprocess, sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
run = lambda c: subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()

GUARD = 'tests/round13166-the-cascade-restarts-without-a-reflow.browser.cjs'
NOTE = 'docs/lane-notes/w15.md'
INDEX = 'docs/lane-notes.md'
PREP, PATCH, LAND = 'scripts/prep-13166.py', 'scripts/patch-13166.py', 'scripts/land-13166.sh'
BUNDLE_RE = re.compile(r'app-1\.[0-9a-f]{10}\.js')

OLD = '        ul.classList.remove("vp-cascade"); void ul.offsetHeight; ul.classList.add("vp-cascade");'
NEW = '''        // Round 13166 (w15): the cascade was restarted by reading offsetHeight, which forces a synchronous reflow of the
        // whole list - one per fill, and at 14,000 nodes it measured 269 ms of the boot's 1,537 ms of script-forced style
        // recalculation. Removing the class and adding it back on the next frame restarts the animation without touching
        // layout: the animation is cancelled by the removal and a fresh one starts when the class returns.
        ul.classList.remove("vp-cascade");
        requestAnimationFrame(function () { ul.classList.add("vp-cascade"); });'''

base = run(['git', 'rev-parse', 'HEAD'])
# the bundle the BASE names is the one this round deletes; the working tree may already carry the renamed, patched one
base_bundle = BUNDLE_RE.search(run(['git', 'show', 'HEAD:index.html'])).group(0)
cur_html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
cur_bundle = BUNDLE_RE.search(cur_html).group(0)

prepared = (cur_bundle != base_bundle and os.path.exists(os.path.join(cwd, cur_bundle))
            and 'Round 13166' in open(os.path.join(cwd, cur_bundle), encoding='utf-8').read())
if prepared:
    print('prep: the tree already carries the fix (%s -> %s)' % (base_bundle, cur_bundle))
else:
    p = os.path.join(cwd, base_bundle)
    s = open(p, encoding='utf-8').read()
    if s.count(OLD) != 1:
        raise SystemExit('prep: the cascade anchor is in %s %d times, expected 1' % (base_bundle, s.count(OLD)))
    open(p, 'w', encoding='utf-8', newline='\n').write(s.replace(OLD, NEW, 1))
    subprocess.run(['node', '--check', p], cwd=cwd, check=True)
    print('prep: the cascade restarts on the next frame in ' + base_bundle)
    for f in sorted(os.listdir(cwd)):   # a bundle index.html does not name is a leftover prep, and relink refuses to guess
        if BUNDLE_RE.fullmatch(f) and f != base_bundle:
            os.remove(os.path.join(cwd, f))
            print('prep: removed the bundle index.html does not name: ' + f)
    subprocess.run(['node', 'scripts/vp-relink.cjs', base_bundle], cwd=cwd, check=True, capture_output=True)
    cur_bundle = BUNDLE_RE.search(open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()).group(0)

note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13166' not in note:
    note = note.rstrip('\n') + '\n' + open(os.path.join(cwd, '.w15-note-13166.md'), encoding='utf-8').read()
    open(os.path.join(cwd, NOTE), 'w', encoding='utf-8', newline='\n').write(note)
    print('prep: the lane note carries round 13166')
note = open(os.path.join(cwd, NOTE), encoding='utf-8').read()
if '## Round 13166' in note:   # a row's number is its file's '## ' headings, raised however the section got there
    idx = open(os.path.join(cwd, INDEX), encoding='utf-8').read()
    n = len([l for l in note.split('\n') if l.startswith('## ')])
    idx2 = re.sub(r'(\[w15\.md\]\(lane-notes/w15\.md\) \| )\d+( \|)', lambda m: m.group(1) + str(n) + m.group(2), idx)
    if idx2 != idx:
        open(os.path.join(cwd, INDEX), 'w', encoding='utf-8', newline='\n').write(idx2)
    print('prep: lane note row says %d sections' % n)

# The ledger row is written HERE, before the gate, and not left to the finish: land.py writes it at commit time, which
# changes the tree after the gate hashed it, and the finish then refuses with "the tree changed since the gate passed"
# (measured at 01:26 - gate saw 7bedf4ff, the tree with the row was 32115d59). Written before the gate, the finish finds
# the row already there and the bytes it commits are the bytes the gate approved.
# The version travels the same way as the ledger row, and for the same reason: land.py writes it after the prep, which
# changes the tree the gate hashed, and the finish then refuses (measured twice: gate 7bedf4ff vs tree 32115d59, then gate
# 97c70d98 vs tree d6fb2780). Written here, land.py sees package.json already carrying it and keeps the round's own bytes.
PKG = 'package.json'
VERSION = '40.7.0'
base_version = re.search(r'"version":\s*"([^"]+)"', run(['git', 'show', 'HEAD:package.json'])).group(1)
key = lambda v: tuple(int(x) for x in re.findall(r'\d+', v)[:3])
if key(VERSION) <= key(base_version):
    raise SystemExit('prep: the claimed version %s is not ahead of the base %s, so this round would write a version '
                     'backwards - break the claim and take a fresh one' % (VERSION, base_version))
pkg = open(os.path.join(cwd, PKG), encoding='utf-8').read()
if '"version": "%s"' % VERSION not in pkg:
    import json as _json
    pkg2 = re.sub(r'("version":\s*")[^"]*(")', lambda m: m.group(1) + VERSION + m.group(2), pkg, count=1)
    _json.loads(pkg2)
    open(os.path.join(cwd, PKG), 'w', encoding='utf-8', newline='\n').write(pkg2)
    print('prep: package.json carries the claimed version ' + VERSION)
NUMBERS = 'rounds/NUMBERS.md'
ROW = '| 13166 | w15 | 2026-12-21 | Round 13166 (w15): the library cascade restarts without forcing a reflow of the list |'
led = open(os.path.join(cwd, NUMBERS), encoding='utf-8').read()
if '| 13166 |' not in led:
    open(os.path.join(cwd, NUMBERS), 'w', encoding='utf-8', newline='\n').write(led.rstrip('\n') + '\n' + ROW + '\n')
    print('prep: the ledger carries the round 13166 row')

files = ['index.html', cur_bundle, 'scripts/bundles.manifest', NOTE, INDEX, PREP, PATCH, LAND, GUARD, NUMBERS, PKG]
if not os.path.exists(os.path.join(cwd, GUARD)):
    raise SystemExit('prep: ' + GUARD + ' is not in the tree, so the round would land without its guard')
# The deleted bundle goes in the module too: mkpatch writes its WHOLEFILE pair with the result "absent", and the gate
# authorises the removal wholesale instead of auditing 79,000 removed lines one grep at a time - which is what made this
# round's gate sit in its first phase for over a hundred seconds and never finish inside a call.
subprocess.run(['python3', 'scripts/mkpatch.py', PATCH, base] + files + [base_bundle], cwd=cwd, check=True)
print('base ' + base)
print('files ' + ' '.join(files))
print('delete ' + base_bundle)
print('patch ' + PATCH)

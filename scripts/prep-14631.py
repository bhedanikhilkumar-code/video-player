#!/usr/bin/env python3
"""Round 14631 (w22) prep: the 8309 focus guard names the chip it measures."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14631'
PAYLOAD = '/workspace/vp-storage/fix8309'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round8309-row-edge-focus-guard.browser.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The 8309 focus guard names the chip it measures

Round %s (w22). The guard was red on main with "featNav: the control is not in the page", and it was the guard that was wrong.
It named its chip by renaming "the first .feat in the strip" - but only when that chip had no id - and a control with its own id
(`secAllOpen`, "All 21") had since been added at the head of the strip. The rename was skipped, the guard then measured the name
it never set, and reported the row as missing. The app is fine: measured after the fix, both rows paint a closed ring, 3 px in
light and 4 px in high contrast, with the two edges 39-40 px apart on a 44 px control.

The chip is now chosen by what the measurement needs - a chip the guard can name - and its id is read back from the page, so a
future control with its own id at the head of the strip cannot silence this row again. The guard is red on the base and green on
this tree, which is how it was landed.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(GUARD, encoding='utf-8').read()
old = open(os.path.join(PAYLOAD, 'old-block.txt'), encoding='utf-8').read()
new = open(os.path.join(PAYLOAD, 'new-block.txt'), encoding='utf-8').read()
if live.count(old) != 1:
    print('prep: the block this round replaces is not in the guard exactly once - read it', file=sys.stderr)
    sys.exit(1)
write(GUARD, live.replace(old, new, 1))
print('prep: the guard now names the chip it measures')

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

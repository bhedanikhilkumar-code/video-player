#!/usr/bin/env python3
"""Round 14723 (w22) prep: round 14692's ledger row names its lane."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14723'
PATCH = 'scripts/patch-' + N + '.py'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
LEDGER = 'rounds/NUMBERS.md'

NOTE_TEXT = """
## Round 14692's ledger row names its lane

Round %s (w22). 14692 landed at 01:44:44 and its row was written with the lane "?", the same way 14663 and 14678 were: its
subject, "Round 14692: the practice loop box says the repeat finished", carries no lane, and by the time this lane's gap_rows could
derive one (from the lane note the round's own commit touched - docs/lane-notes/w15.md) the row was already in the ledger, and
gap_rows only fills holes, it does not rewrite a row.

So this round corrects it the way land.py reads a correction: REPLACED_ROWS in the patch module. The row now reads w15. The prep
also writes the row, so the ledger guard is red on the base and green on this tree; the prep's line is not what lands, the
declaration is, because the lander rebuilds rounds/NUMBERS.md from its own base.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(LEDGER, encoding='utf-8').read()
old = '| 14692 | ? | 2026-12-27 | Round 14692: the practice loop box says the repeat finished |'
new = '| 14692 | w15 | 2026-12-27 | Round 14692: the practice loop box says the repeat finished |'
if live.count(old) != 1:
    print('prep: the 14692 row is not there exactly once with a "?" lane - read it', file=sys.stderr)
    sys.exit(1)
write(LEDGER, live.replace(old, new, 1))
print('prep: round 14692 row names w15')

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
files = [LEDGER, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)

with open(PATCH, 'a', encoding='utf-8') as fh:
    fh.write('''

# Round %s (w22): the row the hole-filler wrote with no lane. The prep's line is dropped by the lander, which rebuilds
# rounds/NUMBERS.md from its own base; REPLACED_ROWS is the declaration it reads for a row it has to rewrite.
REPLACED_ROWS = {
    "14692": "| 14692 | w15 | 2026-12-27 | Round 14692: the practice loop box says the repeat finished |",
}
''' % N)
print('prep: REPLACED_ROWS declares 14692')
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

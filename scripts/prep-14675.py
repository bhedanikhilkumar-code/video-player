#!/usr/bin/env python3
"""Round 14675 (w22) prep: round 14663's ledger row names its lane, and every landed round is checked for a row."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14675'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-every-landed-round-has-a-row.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
LEDGER = 'rounds/NUMBERS.md'

NOTE_TEXT = """
## Round 14663's ledger row names its lane, and every landed round is checked for a row

Round %s (w22). The ledger phase of 14670 reported round 14663 with no row. The row had been written by then, but by land.py's
hole-filler, which writes the number and the subject it can read and puts "?" where the subject carries no lane - so the record
said a round landed and could not say who landed it. The lane is in the round's own lane note: 14663 touched
docs/lane-notes/w11.md, so its row now reads w11.

The audit that found the hole is a phase inside a landing, which means the next hole waits for the next landing to notice and the
landing that notices fails after its merge. The new guard (tests/round%s-every-landed-round-has-a-row.test.cjs) reads the landed
rounds from the subjects on main the way that audit does, and asserts that every one of them has a row, so a landing that dies
before its ledger phase goes red here instead of at the next merge. It also asserts that every row dated the day the ledger is in
names its lane: the "?" rows before this guard are history and are left alone, but a hole filled from now on cannot be nameless.
""" % (N, N)


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


# Fleet rule (main, 2026-12-27): land.py hands the prep the base the lock is holding in VP_BASE, and a prep that resets to its
# own idea of origin/main races the lock - "the base the gate proved ... origin/main is now ...". Use VP_BASE when it is there.
BASE = os.environ.get('VP_BASE') or sh('git', 'rev-parse', 'origin/main').stdout.strip()
sh('git', 'reset', '--hard', BASE)
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to ' + BASE, file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

live = open(LEDGER, encoding='utf-8').read()
old = '| 14663 | ? | 2026-12-27 | Round 14663: the Rate backlog card names the rows it does not show |'
new = '| 14663 | w11 | 2026-12-27 | Round 14663: the Rate backlog card names the rows it does not show |'
if live.count(old) != 1:
    print('prep: the 14663 row is not there exactly once with a "?" lane - read it', file=sys.stderr)
    sys.exit(1)
write(LEDGER, live.replace(old, new, 1))
print('prep: round 14663 row names w11')

src = open('/workspace/vp-storage/fixledger/guard.test.cjs', encoding='utf-8').read().replace('14675', N)
write(GUARD, src)
print('prep: the row guard is in place')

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
files = [LEDGER, GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

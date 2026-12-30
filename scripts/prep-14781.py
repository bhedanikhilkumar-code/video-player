#!/usr/bin/env python3
"""Round 14781 (w22) prep: a failing guard says how long it has been failing."""
import os, re, shutil, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14781'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round' + N + '-a-failing-guard-says-how-long-it-has-been-failing.test.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'
SRC = '/workspace/vp-storage/redsince'

NOTE_TEXT = """
## A failing guard says how long it has been failing

Round %s (w22), from main. docs/sweeps/<date>.json says what ran and what it said, but one day cannot tell a guard that went red
this morning from one that has been red for a week - and the week-old one is the fleet's most expensive item: it blocks a landing
every time a lane's slice picks it up, and nobody is looking at it any more.

Every failing row now carries red_since, the first day of the run of failures it is in, read from the earlier day files in the same
directory. A day the guard did not run is not evidence either way and the walk steps over it; a day it ran and passed ends the run,
so a fixed guard is not called red for ever. The guard pins both: a guard red on every day it ran keeps the first of them across a
gap, and a guard that passed yesterday is red since today.

What the record still does not say: why a guard is red, and whether it is red on main or only on the tree it ran against. Those are
the reader's questions, and the record is careful not to answer them.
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

shutil.copyfile(os.path.join(SRC, 'sweep-record.py'), 'scripts/sweep-record.py')
os.chmod('scripts/sweep-record.py', 0o755)
write(GUARD, open(os.path.join(SRC, 'guard.test.cjs'), encoding='utf-8').read().replace('14781', N))
print('prep: the record now says how long a guard has been red')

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
files = ['scripts/sweep-record.py', GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

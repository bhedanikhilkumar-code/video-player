#!/usr/bin/env python3
"""Round 14975 (w12): sweep from a branch called main - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14975'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## Sweep from a branch called main, not from a detached head

The third pass over the 53, at 07:09 on 2026-12-27 on `origin/main` db73a3834, reported 16 green and 37 red - and five of the
37 were the box again. round13082, round13124, round13138, round13782 and round13959 all stopped at
`Error: Command failed: git reset -q --hard main`. They clone the tree they run in and reset the clone to `main`; my working
tree was a detached head at `origin/main`, so the clone they made had no `main` branch to reset to.

Checked the other way round: with the same tree checked out on a local `main` at the same sha, round13082, round13124,
round13138 and round13782 all pass (19 s, 3 s, 41 s, 3 s) and round13959 still fails on its own claim ("a round that set its
own number gets the landing's"). So the pass at db73a3834 is **20 green and 33 red**, not 16 and 37.

Two rules come out of it, both cheap: a sweep runs from a branch named `main` at the sha being measured, and a red whose
failure line is `git reset -q --hard main` is a red about the box until it is re-run on a branch.

The six that went green since cb63e6db2 are the lock and wait family - round11613, round12456, round12933, round13739,
round13741, round13753 - which is the cluster w13 and w24 have been working through.
"""
if "Sweep from a branch called main" not in text:
    marker = "## A first paint gets its own budget"
    if marker not in text:
        raise SystemExit('prep: no navigation-budget section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the branch section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): sweep from a branch called main

Third pass at db73a3834: 16 green, 37 red - and five of the reds were the box. round13082, 13124, 13138, 13782 and 13959 clone
the tree and reset to main; my tree was a detached head, so the clone had no main. On a real main branch four of them pass
(13959 stays red on its own claim), so the pass is 20 green and 33 red. A red whose line is `git reset -q --hard main` is a
red about the box until it is re-run on a branch.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

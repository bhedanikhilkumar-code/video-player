#!/usr/bin/env python3
"""Round 15034 (w12): fourth pass, twenty-one green - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '15034'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')
SECTION = """
## Fourth pass at a021d3b3f: twenty-one green, thirty-one red, nothing broke

All 53 re-run alone at 08:26 on 2026-12-27 on `origin/main` a021d3b3f, on a quiet tree with no landing in it: **21 pass, 32
fail**. Thirty-one of the failures are the guards' own; round13733 printed PASS and then had not exited at 55 s, the harness
exit hole that belongs to w13. Nothing that passed at db73a3834 fails here.

One went green on its own account: round14103 (the lock wait budget), whose guard file changed in this window. The other four
- round13082, round13124, round13138, round13782, the guards that reset a fixture inside this repository - pass on a quiet
tree, and the retry round14982 put in tests/fixture-repo.cjs is why a background pack no longer turns them red.

The 31 that remain are the lander's own family, with the same failure lines as the last three passes: the sample guards ("the
sample still runs its guards on a tree that names one file"), the version guards ("the landing overwrote a version the round
wrote itself"), the whole-file gate ("the gate did not name the unauthored removal") and round13959 ("a round that set its own
number gets the landing's").
"""
if "Fourth pass at a021d3b3f" not in text:
    marker = "## A toast that queues behind another is not a red"
    if marker not in text:
        raise SystemExit('prep: no toast section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the fourth pass')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): fourth pass, twenty-one green

All 53 alone at a021d3b3f on a quiet tree: 21 pass, 32 fail (31 real, round13733 the harness hang). round14103 went green on
its own; round13082, 13124, 13138 and 13782 pass on a quiet tree with the fixture retry in place. Nothing that passed at
db73a3834 fails now.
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

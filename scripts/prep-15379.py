#!/usr/bin/env python3
"""Round 15379 (w12): the fifty-three run one at a time - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15379'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

reds = [l.strip() for l in open('/downloads/red32.txt', encoding='utf-8') if l.strip()]
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The fifty-three, one at a time: twenty-one green, thirty-two red'
SEC = """
## The fifty-three, one at a time: twenty-one green, thirty-two red

The table earlier in this register was taken three guards at a time on a one-core box, which this register now says is a
measurement of the box. Run again on the same tree one at a time, the same fifty-three come back 21 green and 32 red - six
more green than the parallel run, and every one of the six was a guard that had been reported red for being slow.

The thirty-two that are red on their own are red for their own reasons, and they are the work left in this register:

    %s

Two of them print PASS and still exit 1 (round13812, round13821), which is a measurement to check rather than a verdict: a
guard whose last line is PASS and whose status is 1 is either asserting something after that line or leaving a rejection
behind it. They are on the list with the rest, unnamed as causes until measured.

Nothing in this pass was fixed. What it buys is the list itself: a red that survives being run alone is a red worth a round,
and one that does not is the box.
""" % ('\n    '.join(reds))
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the alone-run table')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the fifty-three, one at a time

21 green, 32 red when the fifty-three run alone - six more green than the three-at-a-time table, all six of them guards that
had been called red for being slow. The thirty-two that survive are listed in the register; two of them print PASS and exit 1,
which is a measurement to check, not a verdict.
""" % N
b = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in b:
    note.write_text(b.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
idx = root / 'docs/lane-notes.md'
it = idx.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row')
cnt = len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))
it = it[:row.start(1)] + str(cnt) + it[row.end(1):]
s = re.search(r'^The rows above sum to (\d+) sections', it, re.M)
if s:
    rows = [int(x) for x in re.findall(r'^\| \[[^\]]+\]\([^)]+\) \| (\d+) \|', it, re.M)]
    if sum(rows) != int(s.group(1)):
        it = it[:s.start(1)] + str(sum(rows)) + it[s.end(1):]
idx.write_text(it, encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-module-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
r = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if r.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (r.stdout + r.stderr)[-500:])
man = (root / patch).read_text(encoding='utf-8')
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(l.startswith('HUNK') and ('"%s ' % name) in l for l in text.splitlines())
miss = [f for f in files if not carried(f, man)]
if miss:
    raise SystemExit('prep: names but does not carry: %s' % ', '.join(miss))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

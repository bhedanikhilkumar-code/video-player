#!/usr/bin/env python3
"""Round 15359 (w12): a sweep three at a time on one CPU measures the box - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15359'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## A sweep three at a time on one CPU is a sweep of the box'
SEC = """
## A sweep three at a time on one CPU is a sweep of the box

The re-sweep of the sixteen revived guards ran three at a time and reported four reds. Run one at a time on the same tree,
two of those four pass in seconds:

    round14966-sleep-five-minute-chip        rc=1 in the parallel sweep  ->  rc=0 in 22 s alone
    round14167-a-jump-chip-that-cannot-move  rc=1 in the parallel sweep  ->  rc=0 in 38 s alone

The two that survive are round15133 and round15094, and they failed on a sentence, not on a boot: the assertion compared the
toast text and printed what it read. That is the shape of a red worth keeping - a guard that dies while loading the page tells
you about the box, and the harness says so itself ("box - 1 CPU(s), cpu pressure some"). w9 measured the same thing from the
other side: three browser guards at once all failed at boot in 41 s, and the same three passed alone in 21, 31 and 36 s.

The third false red is the one that cost the most time: round15124 and round15157 printed PASS and then came back rc=124 at the
100 s ceiling, and I read that as "the guard prints PASS and never exits". Alone on the same tree they exit: 15124 rc=0 in
62 s, 15157 rc=0 in 75 s, both with the harness's own "0 live chrome" line. A guard that prints PASS and is then killed at the
ceiling is a guard that was still finishing, and the ceiling is the thing to raise, not the guard.

So the sweep rule for this box is one guard at a time, or two at most, and a red that is a boot timeout, a `page.evaluate`
timeout or a PASS followed by rc=124 is not written down as a red. The table in the changed-guards section above was taken
three at a time and is superseded by this: the two reds that were real are fixed, and the rest were the box.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the parallel-sweep section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a sweep three at a time on one CPU measures the box

Two of the four reds from the sixteen-guard re-sweep pass alone in 22 s and 38 s (14966, 14167) - they were the box, not the
app. The two that survived (15133, 15094) failed on the toast sentence and are fixed. And the "PASS then rc=124" pair (15124,
15157) exits alone in 62 s and 75 s, so that was the ceiling too. Sweep one at a time on this box, and never write a boot
timeout, a page.evaluate timeout or a PASS-then-killed row down as a red.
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

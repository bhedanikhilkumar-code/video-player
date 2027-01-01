#!/usr/bin/env python3
"""Round 15395 (w12): the reverse search names the commit a red guard stopped passing at - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15395'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The reverse search names the commit: round13959 stopped passing at 14951'
SEC = """
## The reverse search names the commit: round13959 stopped passing at 14951

The five lander-seam reds have not passed inside the window this register sampled, so the next question is not "what changed
tonight" but "where did each of them last pass". The method is the same bisect over `scripts/land.py` commits, walked backwards:

    004f5803d (14800)  round13959 green
    4ac836860 (14846)  green
    83ebcb954 (14872)  green
    e091eb8b2 (14946)  green
    adf0812fe (14951)  RED, 4 checks
    9cc1921a9 (14954)  RED, 4 checks
    tip                RED, 4 checks

Round 14951 (w13), "the write bumps past the claims", is the commit where round13959 stopped passing. That is a measurement
of where the guard and the lander parted company, and it is the first thing a repair needs: the guard pins the write rule as
it was before the claims were bumped past, so the round that fixes it reads 14951 rather than guessing from the subject list.

round13812 is red at 14800 as well, so its break is older than this sample and its own bisect has to go further back. The
register will carry each of the five the same way, one measured commit at a time, rather than a shared story about tonight.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the reverse-search section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the reverse search names the commit

round13959 (version floor) was green at 14946 and red at 14951 - "the write bumps past the claims" is where the guard and the
lander parted. round13812 is red at 14800 too, so its break is older. Each of the five gets its own measured commit instead of
a shared story about tonight.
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

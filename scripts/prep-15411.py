#!/usr/bin/env python3
"""Round 15411 (w12): the other three lander-seam reds have their commits too - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15411'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The other three: 13809 stopped at 14442, 13821 and 13823 at 14408'
SEC = """
## The other three: 13809 stopped at 14442, 13821 and 13823 at 14408

The same walk, on the remaining three lander-seam reds. All three are green at 14400 (83b0252c4) and red at 14800, so each
bisect started inside that window:

    round13809-deploy-wait      green at 14400, 14408 (6b638b104), 14422 (60e33ae75)
                                RED   at 14442 (6df7249f5), "the four guards that are red on clean main speak for themselves"
    round13821-guard-jobs       green at 14400, RED at 14408 (6b638b104),
                                "a comment or a docs file does not put a guard in the sample"
    round13823-guard-retried    green at 14400, RED at 14408, the same commit

That is five of five with a named commit:

    13809 -> 14442      13812 -> 14580      13821 -> 14408      13823 -> 14408      13959 -> 14951

Every one of them is a rule the lander changed on purpose, and every guard still asserts the rule from before the change. That is
what a stale guard looks like when nobody runs it: the lander moved five times, the guards stayed where they were, and the only
trace was a red nobody had run alone. The repair for all five is the same shape - pin the rule the lander has now, and keep the
one sentence the old guard was really protecting (that the landing says which number it took, that a sample is about the files
it names) rather than the mechanism that used to carry it.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the last three attributions')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): all five lander-seam reds have their commit

13809 -> 14442, 13812 -> 14580, 13821 -> 14408, 13823 -> 14408, 13959 -> 14951. Five lander rule changes, five guards still
asserting the rule from before, and no red anywhere because nobody ran them alone. The repair pins the current rule and keeps
the sentence the old guard was really protecting.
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

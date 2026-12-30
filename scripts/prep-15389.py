#!/usr/bin/env python3
"""Round 15389 (w12): five lander-seam guards are red across every version I sampled - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15389'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## Five lander-seam guards are red at every version I sampled'
SEC = """
## Five lander-seam guards are red at every version I sampled

After the fifty-three were run alone, five of the thirty-two reds sat in the lander's own seam, and the tempting reading was
"today's land.py changes made them stale" - a dozen rounds touched `scripts/land.py` tonight. Measured, that reading is wrong.

The method is cheap and exact: put an older `scripts/land.py` in the tree (`git show <commit>:scripts/land.py > scripts/land.py`),
run the guard, put the tip's copy back. Every one of the five is red at 15203 (da8f8e6da), at 15299 (5ed38380e) and at the tip:

    round13809-deploy-wait        red at all three
    round13812-version-race       red at all three, and also at 15256, 15270, 15290, 15314, 15326, 15367
    round13821-guard-jobs         red at all three
    round13823-guard-retried      red at all three
    round13959-version-floor      red at all three, and also at 15256, 15270, 15290, 15314, 15326, 15367

So none of them is tonight's. They pin behaviour that `land.py` does not have in any version this register has sampled, which
makes them a different kind of red from a stale guard: a stale guard used to pass and stopped, and these have not passed inside
the window. What each one is owed is the same treatment in reverse - find the commit where it last passed, and read what
changed there - and that is a pass of its own, not a guess made from the round subjects.

One correction this pass also carries: two of the thirty-two (round13812, round13821) were written into the alone-run section as
"print PASS and still exit 1". They do not. Both are multi-check guards that print a PASS line per check and a final "FAILED n
check(s)"; my first-line extraction read the first PASS. A guard's exit status is its verdict, not its first line.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the bisect section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): five lander-seam guards are red at every version sampled

The five reds in land.py's seam are not tonight's: with an older scripts/land.py dropped in, all five are red at 15203, at
15299 and at the tip, and two of them also at 15256, 15270, 15290, 15314, 15326 and 15367. They have not passed inside the
window, so they need the reverse search - the commit where each last passed. And the "PASS then exit 1" note was mine, not
theirs: they are multi-check guards whose first line is a PASS.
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

#!/usr/bin/env python3
"""Round 15371 (w12): the seventeenth guard in the absolute-path family - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15371'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round15277-lyrics-cut-inside-a-line.browser.cjs'
t = G.read_text(encoding='utf-8')
ABS = "require('/home/sandbox/work/video-player/tests/round538-harness.cjs')"
if ABS in t:
    G.write_text(t.replace(ABS, "require('./round538-harness.cjs')"), encoding='utf-8')
    print('prep: round15277 requires the harness beside it')

H = root / 'tests/round15185-lyrics-cut-paste-one-line.browser.cjs'
ht = H.read_text(encoding='utf-8')
OLD_A = open('/downloads/g15277/old185.txt', encoding='utf-8').read()
NEW_A = open('/downloads/g15277/new185.txt', encoding='utf-8').read().replace('NNNN', N)
if OLD_A in ht:
    H.write_text(ht.replace(OLD_A, NEW_A, 1), encoding='utf-8')
    print('prep: round15185 pins the sentence the app says for a cut line')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The seventeenth one landed after the guard that refuses the shape'
SEC = """
## The seventeenth one landed after the guard that refuses the shape

Round 15310 fixed sixteen guards that required `tests/round538-harness.cjs` by an absolute path into one clone, and added
`tests/round15310-no-guard-requires-the-harness-by-an-absolute-path.test.cjs` so the shape could not come back. It came back
the same night: round15277, landed after that guard was on main, requires
`/home/sandbox/work/video-player/tests/round538-harness.cjs`, and dies in 0 s with MODULE_NOT_FOUND on this box like the other
sixteen did.

The guard was right and it was not run. The gate samples guards rather than running every one on every landing, so a rule that
lives only in a guard is a rule that is checked when the sample happens to include it. That is the same lesson as the family
itself: the file was there, the check existed, and the shape walked past both.

Round 15277's own guard is the one that pins the current sentence - "the first line was cut at the 4000-character limit, so the
times were left out" - which is why the older round15185 fails today: it still expects "the box holds only the first line" for
the same single-line cut. Two dead guards and one stale one, all on one sentence, and only the stale one was red.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the seventeenth section')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): the seventeenth absolute-path guard landed after the guard that refuses it

round15277 requires the harness by /home/sandbox/work/video-player/... and dies in 0 s - the shape round15310's guard refuses.
The gate samples guards, so a rule that lives only in a guard is checked only when the sample includes it. Fixed to a relative
require; round15277 is also the guard that pins the current cut sentence, which is why round15185 is stale.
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
files = ['tests/round15277-lyrics-cut-inside-a-line.browser.cjs', 'tests/round15185-lyrics-cut-paste-one-line.browser.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
mk_files = list(files)
r = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *mk_files], cwd=root, capture_output=True, text=True)
if r.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (r.stdout + r.stderr)[-500:])
man = (root / patch).read_text(encoding='utf-8')
def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(l.startswith('HUNK') and ('"%s ' % name) in l for l in text.splitlines())
miss = [f for f in mk_files if not carried(f, man)]
if miss:
    raise SystemExit('prep: names but does not carry: %s' % ', '.join(miss))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

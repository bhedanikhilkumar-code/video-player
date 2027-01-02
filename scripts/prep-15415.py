#!/usr/bin/env python3
"""Round 15415 (w12): the other three lander-seam reds have their commits too - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15415'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round13959-version-floor.test.cjs'
t = G.read_text(encoding='utf-8')
OLD = open('/downloads/fix13959/old.txt', encoding='utf-8').read()
NEW = open('/downloads/fix13959/new.txt', encoding='utf-8').read()
if 'land.versions_claimed = lambda tok: set()' not in t:
    if OLD not in t:
        raise SystemExit('prep: the tags stub is not where it was')
    G.write_text(t.replace(OLD, NEW, 1), encoding='utf-8')
    print('prep: the driver answers the claims read 14951 added')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The second repair: round13959 needed a stub, not a new rule'
SEC = """
## The second repair: round13959 needed a stub, not a new rule

The five lander-seam reds are not one kind of red, and the second repair shows the difference. round13812 asserted a rule the
lander had replaced, so its repair rewrote the assertions. round13959 asserts things that are still true - the landing writes
its own number, a declared number is kept only when it is not behind the allocation - and it failed because its fixture never
learned about a question the lander started asking.

Round 14951 made `put_version_in_tree` read the claimed versions as well as the tags (`versions_claimed(token())`), so the
guard's driver, which stubbed `tags_on_origin` and nothing else, went to the real origin, read the repository's own claims, and
bumped past the fixture's 71.5 to 170.5.0. All four checks then failed on a number the guard never chose - the same shape as the
stub that returned a list where the real function returns a set (round 14830), which this guard's own comment already records.

The repair is one stub with the shape the function has: `land.versions_claimed = lambda tok: set()`. With it the guard is six
of six, and every assertion it makes is the assertion it made before. A fixture that answers only the questions it was written
for measures the fixture, not the lander.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the second repair')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): round13959 needed a stub, not a new rule

Its assertions were still true; its fixture had never learned the question 14951 added. put_version_in_tree now reads
versions_claimed(token()), so the driver that stubbed only tags_on_origin read the real repository's claims and bumped the
fixture's 71.5 to 170.5.0, failing four checks on a number the guard never chose. One stub with the function's own shape -
a set - and it is six of six with every assertion unchanged.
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
files = ['tests/round13959-version-floor.test.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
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

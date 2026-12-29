#!/usr/bin/env python3
"""Round 15414 (w12): the other three lander-seam reds have their commits too - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15414'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round13812-version-race.test.cjs'
t = G.read_text(encoding='utf-8')
OLD = """check('a tree carrying a version the landing did not allocate still refuses', () => {
  assert.notEqual(r.not_allocated.code, 0, 'it accepted a version this landing never allocated');
  assert.match(r.not_allocated.text, /can never be released|may publish/, 'the refusal does not explain itself: ' + r.not_allocated.text);
});

check('a tree carrying a version with no allocation at all still refuses on the base rule', () => {
  assert.notEqual(r.no_allocation.code, 0, 'it accepted a hand-written version with no allocation');
});"""
NEW = open('/downloads/fix13812/new.txt', encoding='utf-8').read().rstrip('\n')
if OLD in t:
    t = t.replace(OLD, NEW, 1)
    t = t.replace('// and still refuses every version it did not choose.',
                  '// and, since 14580, writes over a version it did not choose rather than refusing it.')
    G.write_text(t, encoding='utf-8')
    print('prep: the two checks now pin the rule 14580 made')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The first repair: round13812 pins the rule 14580 made'
SEC = """
## The first repair: round13812 pins the rule 14580 made

Of the five lander-seam reds, round13812 is the one whose cause was a single rule, so it is the first repair. Its two failing
checks asked for a refusal that round 14580 replaced: a tree carrying a version the landing never allocated used to be refused,
and since 14580 the landing writes its own number over it. Measured on the tip before the change, the guard drives
`check_version_step` and gets code 0 with the log saying "The landing writes that number itself: a prep does not have to carry
it" - the behaviour is the new rule, not a regression.

The repair keeps what the guard was really protecting: that the landing decides the number and says so in its log. It drops the
refusal that used to carry that promise, because the refusal is gone. Red first (two checks, measured), green after (five of
five), and the two cases that still have to refuse - a version whose tag is already on origin - still refuse and still name the
tag.

One thing the repair also records: `check_version_step` asks origin for the published versions, so this guard makes a network
call and returns a number from it (169.9.0 on this box). The check asserts the sentence, not the number, because the number is
the repository's and not the guard's.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the repair')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): round13812 pins the rule 14580 made

The two failing checks asked for a refusal that 14580 replaced - the landing now writes its own version over a tree's. The
repair pins what the guard was protecting (the landing decides the number and says so) and drops the mechanism that is gone.
Red first, green after; the tag-collision case still refuses and still names the tag. The guard makes a network call, so it
asserts the sentence, not the number.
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
files = ['tests/round13812-version-race.test.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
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

#!/usr/bin/env python3
"""Round 15420 (w12): the other three lander-seam reds have their commits too - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15420'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

OLD = "write('// names thing.html\\n')"
NEW = "write(\"const page = 'thing.html';\\n\")"
fixed = []
for rel in ('tests/round13821-guard-jobs.test.cjs', 'tests/round13823-guard-retried.test.cjs'):
    p = root / rel
    t = p.read_text(encoding='utf-8')
    if OLD in t:
        p.write_text(t.replace(OLD, NEW), encoding='utf-8')
    if NEW in p.read_text(encoding='utf-8'):
        fixed.append(rel)
if len(fixed) != 2:
    raise SystemExit('prep: only %d of the two fixtures name the file in code' % len(fixed))
print('prep: both fixtures name the file in code, not in a comment')

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The third repair: two fixtures named the file only in a comment'
SEC = """
## The third repair: two fixtures named the file only in a comment

round13821 and round13823 both stopped passing at 14408 - "a comment or a docs file does not put a guard in the sample" - and
they are the same failure twice. Each builds a fake tree whose guard is one line, `// names thing.html`, and then asks
`guards_naming` to run the guards that name `thing.html`. Since 14408 the match reads the source with its comments removed, so
the fixture's guard names nothing, the fake runner is never called, and both guards report that their own fixture proved
nothing:

    round13821: "the fake runner saw no guard at all"
    round13823: "the fixture retried nothing, so the case proves nothing"

Neither guard was wrong about the lander: they were asking whether a guard that names a touched file runs, and whether a guard
that fails once and passes alone is counted as retried. The fixtures just named the file in the one place the lander now
ignores. One line each - `const page = 'thing.html';` - and both are green again with every check they had.

That is the third kind of lander-seam red in this register: a rule replaced (13812), a question added (13959), and now a place
the lander stopped reading (13821, 13823). The fixture is part of the measurement, and a fixture that answers in a comment is
answering a lander that no longer reads comments.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the third repair')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): two fixtures named the file only in a comment

round13821 and round13823 both broke at 14408: their fake guard was `// names thing.html`, and since 14408 the sample reads the
source with comments removed, so the runner was never called and each guard said its own fixture proved nothing. One line each
- the file named in code - and both are green with every check they had.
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
files = ['tests/round13821-guard-jobs.test.cjs', 'tests/round13823-guard-retried.test.cjs', 'docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N]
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

#!/usr/bin/env python3
"""Round 15408 (w12): round13812 stopped passing at 14580 - the edit is in this file."""
import re, subprocess, sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
N = '15408'
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## round13812 stopped passing at 14580, where the version became the landing'
SEC = """
## round13812 stopped passing at 14580, where the version became the landing's to write

The same backwards bisect over `scripts/land.py`, one commit at a time, on the second of the five:

    8eff2abbb (14200)  round13812 green
    83b0252c4 (14400)  green
    0b8d7c3c3 (14397)  green
    4f7bb6de0 (14463)  green
    ea6aa30c3 (14485)  green
    753c3827e (14508)  green
    a92fa4eac (14543)  green
    84527d283 (14570)  green
    093e76df8 (14580)  RED, 2 checks

Round 14580 (w13), "the version is the landing's to write", is where this guard and the lander parted. That round made the
landing write its own version, so a tree that carries a version the landing never allocated is now overwritten rather than
refused - which is precisely the two checks round13812 still asserts. It is a stale guard with a named cause, and the repair
is to pin the new rule (the landing writes it, and the log says which number it took) rather than the old refusal.

Two of the five now have their commit. The other three - 13809, 13821, 13823 - still need the same walk, and the register will
carry them the same way: a commit, not a story.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the 13812 attribution')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): round13812 stopped passing at 14580

Bisect over land.py commits: green at 14570, red at 14580 - "the version is the landing's to write". That round made the
landing write its own version, so a tree carrying one it never allocated is overwritten, not refused; the guard still asserts
the refusal. Stale with a named cause; the repair pins the new rule.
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

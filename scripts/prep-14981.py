#!/usr/bin/env python3
"""Round 14981 (w12): a reset red is a busy tree - the edit is in this file."""
import re
import subprocess
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()

def git(*args):
    return subprocess.check_output(['git', *args], cwd=root, text=True).strip()

N = '14981'
NOTE = root / 'docs/guard-health.md'
text = NOTE.read_text(encoding='utf-8')

SECTION = """
## A red about `git reset -q --hard main` is a red about a busy tree, not a detached head

The section below, written an hour earlier, blamed the detached head for four guards that stopped at
`Error: Command failed: git reset -q --hard main`. That was wrong, and measured wrong the same day: at 07:23, at the same sha
535b46819, on a **detached** head, all four pass - round13124 in 4 s, round13082 in 13 s, round13782 in 2 s, round13138 in
36.7 s.

What actually happened at 07:11: the tree was busy. My own landing had just run, and git packs a repository in the background
after a fetch or a commit (`Auto packing the repository in background for optimum performance`, in the lander's own output),
and the guards that build a fixture against this repository reset inside it while that pack held the tree. A guard that
resets a repository someone else is using is not a guard that found anything.

So the rule is narrower and it costs one line to follow: a red whose line is `git reset -q --hard main` is a red about the
tree being busy - re-run it when nothing else has the repository, and never sweep the tree a landing is landing in. The
branch rule below still stands on its own (a sweep from a branch named `main` is cheaper to reason about), but it did not fix
this, and the count in that section, 20 green and 33 red, stands: those four are green either way, only the reason differs.
"""
if "A red about `git reset -q --hard main` is a red about a busy tree" not in text:
    marker = "## Sweep from a branch called main, not from a detached head"
    if marker not in text:
        raise SystemExit('prep: no branch section to anchor on')
    NOTE.write_text(text.replace(marker, SECTION.strip('\n') + '\n\n' + marker, 1), encoding='utf-8')
    print('prep: the register carries the busy-tree correction')

note = root / 'docs/lane-notes/library.md'
LANE = """## Round %s (w12): a reset red is a busy tree

The detached head was not the cause of the `git reset -q --hard main` reds: at the same sha, on a detached head, round13124,
13082, 13782 and 13138 all pass (4 s, 13 s, 2 s, 36.7 s). The tree was busy - a background git pack from my own landing held
it while the guards reset a fixture against it. Re-run such a red when nothing else has the repository, and never sweep the
tree a landing is landing in.
""" % N
body = note.read_text(encoding='utf-8')
if LANE.splitlines()[0] not in body:
    note.write_text(body.rstrip('\n') + '\n\n' + LANE, encoding='utf-8')
index = root / 'docs/lane-notes.md'
it = index.read_text(encoding='utf-8')
row = re.search(r'^\| \[library\.md\]\(lane-notes/library\.md\) \| (\d+) \|', it, re.M)
if not row:
    raise SystemExit('prep: missing library row in the lane index')
index.write_text(it[:row.start(1)] + str(len(re.findall(r'^## ', note.read_text(encoding='utf-8'), re.M))) + it[row.end(1):], encoding='utf-8')

base = git('rev-parse', 'HEAD')
patch = 'scripts/patch-%s.py' % N
files = ['docs/guard-health.md', 'docs/lane-notes/library.md', 'docs/lane-notes.md', 'scripts/prep-%s.py' % N, patch]
result = subprocess.run(['python3', 'scripts/mkpatch.py', patch, base, *files], cwd=root, capture_output=True, text=True)
if result.returncode:
    raise SystemExit('prep: mkpatch failed: ' + (result.stdout + result.stderr)[-600:])
manifest = (root / patch).read_text(encoding='utf-8')

def carried(name, text):
    if ("io.open('%s'" % name) in text:
        return True
    return any(line.startswith('HUNK') and ('"%s ' % name) in line for line in text.splitlines())

missing = [n for n in files if n != patch and not carried(n, manifest)]
if missing:
    raise SystemExit('prep: the patch names but does not carry: %s' % ', '.join(missing))
print('base ' + base)
print('files ' + ' '.join(files))
print('patch ' + patch)

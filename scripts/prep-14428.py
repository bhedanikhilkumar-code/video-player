#!/usr/bin/env python3
"""Round 14428 (w22) prep: the two counting definitions go in the lane note."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14428'
PATCH = 'scripts/patch-' + N + '.py'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The lane counter's two numbers, and which one to say out loud

Round %s (w22). The lane reports main's size to the main agent every fifteen minutes, and the two numbers were being read as
one. They are not the same measurement:

- **commits** is `git rev-list --count --since=<local midnight> origin/main`: every commit reachable from main since midnight,
  merges included. On 2026-12-26 at 01:30 that was 45.
- **merges** is the same with `--merges`: how many of those are merge commits, which on this repository is how many rounds
  landed. At the same moment that was 23, and `--first-parent` over the same window was also 23, because main's own line is
  exactly the merges - every round lands as a pull-request merge.

45 = 23 merges + 22 ordinary commits (each round's own commit on its branch), so "45 commits" counts every round twice. Until
2026-12-26 the Complete line carried the commits number, for continuity within the day; from 2026-12-27 it carries merges,
because that is how many rounds landed. Either number is only true with the window written beside it - the sha and the
`--since` value - which is why every report now prints both.
""" % N


def sh(*a):
    return subprocess.run(list(a), capture_output=True, text=True)


def write(path, text):
    with open(path, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(text)


sh('git', 'reset', '--hard', 'origin/main')
if sh('git', 'rev-parse', 'HEAD').returncode != 0:
    print('prep: could not reset to origin/main', file=sys.stderr)
    sys.exit(1)
if os.path.exists(PATCH):
    os.remove(PATCH)

note = open(NOTE, encoding='utf-8').read()
write(NOTE, note.rstrip('\n') + '\n' + NOTE_TEXT)

index = open('docs/lane-notes.md', encoding='utf-8').read()
row = re.search(r'\[w22\.md\]\(lane-notes/w22\.md\) \| (\d+) \|', index)
if not row:
    print('prep: no w22 row in docs/lane-notes.md - read it', file=sys.stderr)
    sys.exit(1)
index = index[:row.start(1)] + str(int(row.group(1)) + 1) + index[row.end(1):]
write('docs/lane-notes.md', index)

base = sh('git', 'rev-parse', 'HEAD').stdout.strip()
files = [NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

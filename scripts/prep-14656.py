#!/usr/bin/env python3
"""Round 14656 (w22) prep: the 443 subtitle-race guard asserts the off state, not one sentence of copy."""
import os, re, subprocess, sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
os.chdir(ROOT)
N = os.environ.get('VP_NUM') or '14656'
PATCH = 'scripts/patch-' + N + '.py'
GUARD = 'tests/round443-subtitle-race.browser.cjs'
NOTE = 'docs/lane-notes/w22.md'
PREP = 'scripts/prep-' + N + '.py'
LAND = 'scripts/land-' + N + '.sh'

NOTE_TEXT = """
## The 443 subtitle-race guard asserts the off state, not a sentence of copy

Round %s (w22). The guard was red on main with the note reading "Subtitles loaded: Toggle.srt (1 line) Captions are off. The
Subtitles chip turns them back on." where it wanted "turned off". The app is right and the guard was stale: round 5957 made
"Subtitles off" a toggle that keeps the file loaded, and the note has said the captions are off and named the way back ever
since. The guard's own comment already described that toggle; this one assertion was missed in the same edit.

Two more assertions in the same guard pinned an empty note, and the note is not empty in either place any more: a source with no
subtitles carries the standing hint ("This file has no subtitles. Load a subtitle file with the button below."), and the closed
player clears the line. Those two now assert the claim they were always making - the discarded file is not spoken about - by name.

The race the guard exists for still holds, and every other check in it passed: the stale read after a newer pick is ignored, the
track stays after Off and is hidden rather than removed, the chip reads "Subtitles: off", the second tap shows the same file, and
a source switch and Close still discard a pending read. Each assertion now asks what the check is for instead of pinning the
sentence or the emptiness that carried it, so the next reword or hint does not take the row down again.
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

live = open(GUARD, encoding='utf-8').read()
blocks = [
    ('/workspace/vp-storage/fix443/old.txt', '/workspace/vp-storage/fix443/new.txt'),
    ('/workspace/vp-storage/fix443/old2.txt', '/workspace/vp-storage/fix443/new2.txt'),
]
for o, n in blocks:
    old = open(o, encoding='utf-8').read()
    new = open(n, encoding='utf-8').read().replace('14656', N)
    if live.count(old) != 1:
        print('prep: a block this round replaces is not in the guard exactly once: ' + o, file=sys.stderr)
        sys.exit(1)
    live = live.replace(old, new, 1)
write(GUARD, live)
print('prep: the guard now asserts the off state and the stale names')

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
files = [GUARD, NOTE, 'docs/lane-notes.md', PREP, LAND]
r = sh('python3', 'scripts/mkpatch.py', PATCH, base, *files)
sys.stdout.write(r.stdout)
if r.returncode != 0:
    sys.stderr.write(r.stderr)
    sys.exit(1)
print('base ' + base)
print('files ' + ' '.join(files + [PATCH]))

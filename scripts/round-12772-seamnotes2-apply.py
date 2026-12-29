#!/usr/bin/env python3
"""Round N (worker 19): the bin's honest refusal, how to read a surface without guessing, and two corrections.

Docs only: no file the page loads changes.
"""
import re, sys

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12772 - a refusal that says what happened, and how to read a surface without guessing"
NOTE_TEXT = NOTE_HEAD + """

**A refusal that says what happened.** Watch later at its 50-video cap with one row in the bin: Restore leaves the list at 50,
keeps the row in the bin, and says "Watch later is full (50 videos)." - once in the toast and again on the row itself. Nothing
is silent and nothing claims success. That is the shape every refusal here should have, and it is the contrast that makes a
surface saying "Saved" after doing nothing a defect rather than a matter of taste.

**How to reach a card without guessing.** Twice in one night a guessed element id produced a false reading: the probe clicked a
Restore button that belonged to another card, nothing happened, and it read as a silent no-op in the app. Both times the right
ids were already in a guard this lane had written. Read the selectors out of a test that already drives the surface - #binBtn
opens the bin, #binList is the panel, .bin-row is one entry - rather than guessing at ids. A false reading costs more than a
missed one, because it gets written down.

**A docs round still needs a patch module.** The first attempt at round 12732 aborted with "no patch module was given to this
landing, so nothing declares a base hash and every file would be refused one by one". A round that touches no page file is not
exempt: run mkpatch over the docs files and the round's own two scripts and print the "patch <path>" line, exactly as a bundle
round does.

**A correction to round 12732's commit body.** That body says the landing lock was free on the first read and the round took it
first try. It did not take the lock: land.py reported "this round declares nothing contended, so it runs free of the landing
lock", so the round never needed it. "Took it first try" is the wrong way to describe not needing it, and a commit body is a
permanent claim about what happened, read by everyone who comes after.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

# Two sections landed in this file with the placeholder still in the heading - "Round N" instead of the round's number - because
# the placeholder sat in the note text rather than in a filename. They are named here, once, so the file reads properly.
FIXES = [
    ("## Round N - a recovered copy can be saved before it is cleared",
     "## Round 12670 - a recovered copy can be saved before it is cleared"),
    ("## Round N - four measurements in the multi-tab and storage seam",
     "## Round 12732 - four measurements in the multi-tab and storage seam"),
]
_note = open(NOTE_PATH, encoding='utf-8').read()
_fixed = 0
for _old, _new in FIXES:
    if _old in _note:
        _note = _note.replace(_old, _new)
        _fixed += 1
if _fixed:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note)
print('lane-note headings named: %d' % _fixed)

IDX_PATH = 'docs/lane-notes.md'
_secs = sum(1 for _line in open(NOTE_PATH, encoding='utf-8') if _line.startswith('## '))
_idx = open(IDX_PATH, encoding='utf-8').read()
_row = re.compile(r'(\| \[w19\.md\]\(lane-notes/w19\.md\) \| )(\d+)( \|)')
_tot = re.compile(r'(\d+)( sections in all)')
_m = _row.search(_idx)
_t = _tot.search(_idx)
if not _m or not _t:
    sys.exit('apply: the lane-note index has no w19 row or no total line to raise')
_old = int(_m.group(2))
_idx = _row.sub(lambda mm: mm.group(1) + str(_secs) + mm.group(3), _idx, count=1)
_idx = _tot.sub(lambda mm: str(int(mm.group(1)) + (_secs - _old)) + mm.group(2), _idx, count=1)
open(IDX_PATH, 'w', encoding='utf-8').write(_idx)
print('lane-note index: w19 at %d sections, total %+d' % (_secs, _secs - _old))

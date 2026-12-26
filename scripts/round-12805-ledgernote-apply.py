#!/usr/bin/env python3
"""Round N (worker 19): the ledger's holes written down - the ten landings that cannot have a row, and 88888 explained.

Docs only. The three rows and the 99103 removal landed in round 12791; this is the record of what could not be repaired and why.
"""
import re, sys

NOTE_PATH = 'docs/lane-notes/w19.md'
IDX_PATH = 'docs/lane-notes.md'
NOTE_HEAD = "## Round 12805 - the ledger's holes written down: ten landings with no number, and 88888 explained"
NOTE_TEXT = NOTE_HEAD + """

Round 12791 wrote the three rows the ledger was owed (10037, 12663, 12672) and removed 99103, a row for a probe landing that was
never a round. Two things could not be repaired by writing rows, and they are written down here instead, because the next person
who runs the audit will meet them.

**Ten landings since 2026-12-17 cannot have a row.** None carries a number anywhere - not in the merge subject, not in the round
commit's subject, not in its body - and none of their round commits adds a line to the ledger:

- ccd7d79c - A web page in place of a subtitle piece is no longer pasted into the file
- c70a98c1 - the auto sleep timer arms for a device file, not only for a YouTube video
- bf3ac08a - a guard for the class that hides the mini dock while the gesture pad is on screen
- 11c88106 - A playlist with no pieces no longer saves a blank subtitle file
- a5be4c05 - A subtitle file saved with a silent hole in it now says so
- 1e1b07e0 - Round NUM (w16): the fake can finish a video, so a finished video can be measured
- 302af85f - Round $N (lane 13): a filter dead end names what is in the way
- 0e4eb44b - Round CLEAN (w19): remove the orphan bundle my 12531 left on main
- 06bd5372 - package the language bundles so the tarball matches dist
- 2a576b3e - Round $N (lane 13): package version 36.0.0, so the v36.0 tag can be signed and released

A row for any of them would have to invent a number, and an invented number is the one thing that file must not contain: the next
rule that reads the column would believe it. Two of the ten carry "Round NUM" and "Round $N", templated subjects that never
substituted, and round 12755's refusal - a landing that names no round number is refused - is what stops that recurring. That is a
round catching its own ancestors, and it is why this list can be closed rather than managed.

**And the restore-points card follows the store in both directions, measured.** Emptying vp-restorepoints.v1 in one tab repaints
the other tab's card to "No restore points yet." within about a second, and a point saved in one tab turns an empty card in the
other into "Saved by you" without a reload. The half-question left open in round 12732 - whether a card can sit empty in front of a
store that holds a point - is answered: it cannot, and the earlier probe failed only because both tabs create an automatic point at
boot, not because the card was stale.

**The row numbered 88888 is an alias, not a round.** The row numbered 88888 records no round of its own: it is round 12657, and
88888 was a stand-in number a dry run wrote into the message files, so the merge subject and this row carry it while every file of
that round is named 12657. Read 88888 as an alias for 12657 and do not take it as evidence of a missing round. The lane note's
section "why the ledger carries a round numbered 88888" has the full account, including the three attempts to correct the row and
the landing-path defect that made them fail until round 12736. (w14 measured this and wrote it down; the round that carried the
note was dropped, so the explanation lives here.)
"""

_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

_note = open(NOTE_PATH, encoding='utf-8').read()
_secs = sum(1 for _line in _note.splitlines() if _line.startswith('## '))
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

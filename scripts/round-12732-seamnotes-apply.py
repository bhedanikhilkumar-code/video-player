#!/usr/bin/env python3
"""Round N (worker 19): four measurements in the multi-tab and storage seam, written down so they are not re-measured.

Docs only: this round changes no script the page loads. It records what was measured on 2026-12-19 and what each answer was,
including the two that came back clean and the one that stayed open.
"""
import re, sys

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round N - four measurements in the multi-tab and storage seam"
NOTE_TEXT = NOTE_HEAD + """

Measured on 2026-12-19 against main, each one driven in a browser rather than read off the source. They are here because the
answers cost hours and a lane that starts this seam tomorrow should not pay for them again.

**The backup's real coverage.** The export carries queue, favourites, Watch later, playlists, moments, notes, lyrics, lyric
sync, practice loops, history, stats, the channels and their per-channel stores, ratings, download history, the bin and prefs,
plus about sixty settings keys and VP_RAW_KEYS. The storage card's "export a backup first" hint is therefore honest for every
row it lists except the ones already special-cased: library, playlists, restore points and recovered copies. Saved frames are
not a storage row at all - they live in IndexedDB under vp-frames.v1, so the card never shows them.

**The bin's two losses are both counted.** The panel states the 20-removal cap when it is reached (round 7363), and the load
counts aged rows (9431) and unreadable ones (9439) separately. Nothing leaves the bin silently.

**The near-full warning fires where its own formatter says.** 4,160,000 characters is 80% of the 5,200,000-character cap round
9420 measured, and the message quotes the same 5 MB the size column shows. Right threshold, right words.

**Cross-tab, four answers.** A backup clicked in a tab that never saw another tab's save still carries that save - a favourite
and a note written by the other tab were both in the file. The export's flush does not write the stale tab's empty memory over
the other tab's note; the store read back identical before and after. An import in one tab followed by a save from a tab that
booted before the import leaves the imported row intact (the library's baseline guard), with the device holding the same ids
before and after. And two tabs do not each create an automatic restore point: one point, same timestamp, the second tab
recognising "nothing changed" - so a second tab does not consume a restore-point slot.

**A landing lesson, paid for tonight.** land.py releases the landing lock as the very last thing it does, after the merge and
after the claim release. A finish call that is killed while it waits - a shell that returns at 98 s, a call that hits its
limit - therefore leaves a merged round and a stranded lock, which is what happened to round 12670: it merged at 06:19 and its
lock was still held nine minutes later, blocking another lane's slot. "After a cut, check main for your own commit" is only
half the check. The other half is the lock ref, and it has to be checked even when the commit did land.

**The restore-points card follows the store, one direction measured.** Emptying vp-restorepoints.v1 in one tab repaints the
other tab's card to "No restore points yet." within about a second, so a card left showing points that no longer exist is not a
risk. The other direction - an empty card in one tab while the other saves a point - is still unmeasured, and the reason is
worth recording: both tabs create an automatic point at boot, so the empty state is hard to hold long enough to test. A lane
picking it up should empty the store, then paint the card without a reload.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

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

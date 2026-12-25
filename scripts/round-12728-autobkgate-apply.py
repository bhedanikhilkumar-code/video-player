#!/usr/bin/env python3
"""Round 12728 (library lane): the Automatic backup hint promises a gate the schedule did not keep.

Measured on the tip: with a weekly schedule set and no lists at all, three notes on three videos downloaded a backup
file by itself - over a line that says "It waits until you have saved at least three videos". Re-apply the fix onto the
base the lock holds."""
import glob
import hashlib
import os
import sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

OLD_COUNT = ('  function bkCount() { var n = lib.queue.length + lib.favs.length + lib.later.length; (playlists || []).forEach(function (p) { n += (p && p.items ? p.items.length : 0); }); if (typeof marks === "object" && marks) n += Object.keys(marks).length; if (typeof notes === "object" && notes) n += Object.keys(notes).length; return n; }')

NEW_COUNT = OLD_COUNT + '''
  // Round 12728 (library lane): the Automatic backup line says "It waits until you have saved at least three videos", and
  // the schedule's gate asked bkCount(), which also counts a video for having a note or a saved moment - so three notes on
  // videos saved in no list downloaded a backup file by itself, over a sentence that said it would wait. The gate counts
  // the saved rows the sentence names now. bkCount keeps its wider count for the reminder card, whose job is to say that
  // this device holds data at all - a device whose only data is notes still needs that nudge, and its own guard holds it.
  function bkSavedCount12728() { var n = lib.queue.length + lib.favs.length + lib.later.length; (playlists || []).forEach(function (p) { n += (p && p.items ? p.items.length : 0); }); return n; }'''

if s.count(OLD_COUNT) != 1:
    sys.exit('apply: bkCount is not where round 12728 expects it (%d)' % s.count(OLD_COUNT))
s = s.replace(OLD_COUNT, NEW_COUNT)

OLD_GATE = '        if (bkCount() < 3) return;'
NEW_GATE = '        if (bkSavedCount12728() < 3) return;'
if s.count(OLD_GATE) != 1:
    sys.exit('apply: the automatic backup gate is not where round 12728 expects it (%d)' % s.count(OLD_GATE))
s = s.replace(OLD_GATE, NEW_GATE)

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)

# The lane note. The prep resets the tree, so the note has to be written here or it is lost with the reset. This lane has
# no notes file yet, so it adds one and a row to the index.
NOTE_PATH = 'docs/lane-notes/library.md'
NOTE_HEAD = '## Round 12728 (library lane): the automatic backup waits for the videos its line names'
NOTE_TEXT = NOTE_HEAD + """

The Automatic backup row says: "When the last backup is that old, the app downloads a new backup file by itself. It waits
until you have saved at least three videos." Measured on the tip, with a weekly schedule set, no backup ever made and no
lists at all: three notes on three videos downloaded a backup file by itself, and so did three saved moments. The gate
asked bkCount(), which counts a video for being in a list, for being in a playlist, and again for having a note or a
moment - so the sentence's "saved at least three videos" was not what the schedule waited for.

The schedule's gate counts the saved rows the sentence names now: queue, favourites, Watch later and the videos inside
playlists. Three notes and no lists wait; three moments and no lists wait; two saved videos and a note wait; three saved
videos still download the file by themselves. Round 12705's own rule ("the gate counts what the sentence says it counts")
is what this round finishes for the two stores it left counting.

The reminder card keeps bkCount(). Its sentence is about this device holding data at all, and a device whose only data is
notes still needs the nudge, so the guard holds that half too: with three notes and no lists the card is up while no file
is downloaded. Weakening the reminder to make the schedule's line true would have been the wrong half to fix.

Red first: the guard drives three notes with no lists and reads the download the tip makes ("no file is downloaded by
itself" is the red), then three moments, then two saved videos and a note, and keeps three saved videos as its control.
"""
note = ''
if os.path.exists(NOTE_PATH):
    note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    if note:
        open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)
    else:
        open(NOTE_PATH, 'w', encoding='utf-8').write('''---
id: lane-notes-library
type: notes
aliases: [library lane notes, search lane notes]
---

# The library and search lane

The library card and what it claims about its contents, the search box across titles, names and notes, the sort
controls, and the empty library or a search that matches nothing. Branches land under `library/`.

''' + NOTE_TEXT)

# The index row, and the total it carries. Read the total from the file rather than writing a number this tree measured:
# the prep resets to whatever base the lock holds, and a lane that landed in between may have moved it.
INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
ROW = ('| [library.md](lane-notes/library.md) | 1 | The library and search lane: the automatic backup\'s three-video gate, '
       'what the card\'s own line promises, and the reminder that still speaks for a device holding only notes. |')
if '[library.md](lane-notes/library.md)' not in idx:
    sep = '| --- | --- | --- |'
    if sep not in idx:
        sys.exit('apply: the lane-notes index table is not where round 12728 expects it')
    idx = idx.replace(sep, sep + '\n' + ROW, 1)
    import re
    m = re.search(r'(\d+) sections in all', idx)
    if m:
        idx = idx[:m.start(1)] + str(int(m.group(1)) + 1) + idx[m.end(1):]
    open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 12728 ->', name)

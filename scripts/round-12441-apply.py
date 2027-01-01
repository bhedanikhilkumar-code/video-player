#!/usr/bin/env python3
"""Round 12441 (worker 19): record why the two sites the queue undo ratchet still counts are not defects. No behaviour change -
a comment at each site, because the next person to read that code will not read the lane note, and the note itself."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('      if (okLib7445_7 === false) { lib.queue = snapQ9320; renderLib(); }',
     '      // Round 12441 (worker 19): the queue undo ratchet counts this line and is right to; it is a counted site, not a defect\n'
     '      // and not unfinished work. snapQ9320 is taken at the top of this handler and this line runs at the bottom of the same\n'
     '      // synchronous handler, so no other tab can write between the snapshot and the rollback - the window is zero. Measured:\n'
     '      // the guard that stubs setItem to refuse the queue write and queues a row from a second tab passes on the unchanged tree.\n'
     '      if (okLib7445_7 === false) { lib.queue = snapQ9320; renderLib(); }', 'the rollback')

must('      if (okLib7445_6 !== false) toastUndo(msg, function () { lib.queue = snapQ; lib.later = snapL; qPos = sp; qAfter = sa; saveLib(); renderLib(); }, T("Queue and Watch later restored"));',
     '      // Round 12441 (worker 19): the ratchet counts this undo too, and it is not an observable defect either. Restoring both\n'
     '      // snapshots drops a row another tab queued, but the save path merges the queue with the store, so the row is back in the\n'
     '      // store and in the panel by the time the undo returns. Measured: a playlist parked into a 49-row Watch later, a row\n'
     '      // queued from a second tab meanwhile, and the Undo leaves both the store and the panel holding that row on the\n'
     '      // unchanged tree. Worth merging if the merge on save ever goes away; nothing to fix while it is there.\n'
     '      if (okLib7445_6 !== false) toastUndo(msg, function () { lib.queue = snapQ; lib.later = snapL; qPos = sp; qAfter = sa; saveLib(); renderLib(); }, T("Queue and Watch later restored"));', 'the park undo')

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12441 - the ratchet\'s last two sites are both counted and neither is a defect'
NOTE_TEXT = NOTE_HEAD + """

The queue undo ratchet ends at 2, and both are recorded as counted-but-not-defects, with the measurement behind each:

1. The refused-write rollback in the paste-links add. Its snapshot and its rollback sit in one synchronous handler, so no other
tab can write between them: the window is zero. The guard that stubs Storage.prototype.setItem to refuse the queue write and
queues a row from a second tab passes on the unchanged tree.
2. The park-into-Watch-later undo, which restores two snapshots. Restoring them drops a row another tab queued - but the save
path merges the queue with the store, so the row is back in the store and in the panel by the time the undo returns. Measured:
a playlist parked into a 49-row Watch later, a row queued from a second tab meanwhile, and the Undo leaves both the store and the
panel holding that row on the unchanged tree.

I had called the second one a real defect on inspection. The guard says otherwise, and the guard is the evidence. Both sites
carry a comment saying what was measured, because the next person to read that code will not read this note, and the ratchet
stays at 2 so the number is honest rather than flattering. If the merge on save is ever removed, the park undo becomes a real
defect and the comment says so.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)
print('applied the record round ->', name)

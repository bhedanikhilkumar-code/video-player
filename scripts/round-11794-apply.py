#!/usr/bin/env python3
"""Round 11794 (worker 19): the Pick many bar's "Remove" Undo wrote the queue snapshot back, so a row another tab
queued between the removal and the undo was dropped. Re-apply the fix onto the base the lock holds."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

OLD = 'toastUndo(T("Removed from queue"), function () { lib.queue = snapQ; qPos = snapP; qAfter = sa; qPicked = snapSel;'
NEW = ('toastUndo(T("Removed from queue"), function () {\n'
       '      // Round 11794 (worker 19): the Undo wrote the queue snapshot back, so a row another tab queued between the\n'
       '      // removal and the undo was dropped. A removal, so it takes round 11333\'s Kept helper.\n'
       '      vpOrderedUndoQueueKept11333(snapQ, snapP, sa); qPicked = snapSel;')
if s.count(OLD) != 1:
    sys.exit('apply: the pick bar Remove undo is not where round 11794 expects it (%d)' % s.count(OLD))
s = s.replace(OLD, NEW)

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)

r = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
t = open(r, encoding='utf-8').read()
m = re.search(r'const RATCHET = (\d+);', t)
if not m:
    sys.exit('apply: the ratchet line is not where round 11794 expects it')
n = int(m.group(1))
if n not in (45, 46, 47):
    sys.exit('apply: the ratchet is %d, not 45, 46 or 47' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 11794: the pick bar\'s Remove stopped writing the snapshot back' % (n - 1) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)

# The lane note. The prep resets the tree, so the note has to be written here or it is lost with the reset.
NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 11794 - the pick bar\'s Remove undo dropped the row another tab had queued'
NOTE_TEXT = NOTE_HEAD + """

The Pick many bar's "Remove" takes the picked rows out of the queue. Its Undo wrote the queue snapshot back, so a row
another tab queued between the removal and the undo was dropped while the note said "Queue restored". Measured with two
tabs on [A, B, C] with A playing: this tab picks C and presses Remove ([A, B]), the other tab queues a favourite, and the
Undo left three rows where four were watched.

This is a removal, so it takes round 11333's Kept helper: the snapshot's rows back and the row queued since kept. After:
[A, B, C, F]. The single-row Remove has been right since round 9913; this is the pick bar's copy of it, and the chip only
became drivable in round 11250, which made the bar ask by id.

The queue undo ratchet drops by one in the same commit. Bitten on the base: the guard fails by name with [A, B, C] on
main.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 11794 ->', name)

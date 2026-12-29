#!/usr/bin/env python3
"""Round 11335 (worker 19): the Pick many bar's "Play next" Undo wrote the queue snapshot back, so a row another tab
queued between the move and the undo was dropped. Re-apply the fix onto the base the lock holds."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

OLD = ('toastUndo(cur ? T("Picked videos play next.") : T("Nothing playing from the queue - picked videos moved to the top."), function () { lib.queue = snapQ; qPos = snapP; qAfter = sa; qPicked = snapSel;')
NEW = ('toastUndo(cur ? T("Picked videos play next.") : T("Nothing playing from the queue - picked videos moved to the top."), function () {\n'
       '      // Round 11335 (worker 19): the Undo wrote the queue snapshot back, so a row another tab queued between the move\n'
       '      // and the undo was dropped. The move is a reorder - no row leaves - so round 11228\'s helper is the right one here.\n'
       '      vpOrderedUndoQueue11228(snapQ, snapP, sa); qPicked = snapSel;')
if s.count(OLD) != 1:
    sys.exit('apply: the Play next undo is not where round 11335 expects it (%d)' % s.count(OLD))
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
    sys.exit('apply: the ratchet line is not where round 11335 expects it')
n = int(m.group(1))
if n not in (46, 47, 48):
    sys.exit('apply: the ratchet is %d, not 46, 47 or 48' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 11335: Play next stopped writing the snapshot back' % (n - 1) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)
# The lane note. The prep resets the tree, so the note has to be written here or it is lost with the reset.
NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 11335 - the Play next undo dropped the row another tab had queued'
NOTE_TEXT = NOTE_HEAD + """

The Pick many bar's "Play next" lifts the picked rows out of their spots and lays them right after the playing one. Its
Undo wrote the queue snapshot back, so a row another tab queued between the move and the undo was dropped while the note
said "Queue restored". Measured with two tabs on [A, B, C] with A playing: this tab picks C and presses Play next
([A, C, B]), the other tab queues a favourite, and the Undo left three rows where four were watched.

This move is a reorder - no row leaves the queue - so round 11228's helper is the right one here and the Kept helper
round 11333 added is not needed: the snapshot's order laid onto the queue as the store has it, so the row queued since
follows. After: [A, B, C, F]. The chip only became drivable in round 11250, which made the Pick many bar ask by id.

The queue undo ratchet drops by one in the same commit, from whatever 11333 left it at. Bitten on the base: the guard
fails by name with [A, B, C] on main.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 11335 ->', name)

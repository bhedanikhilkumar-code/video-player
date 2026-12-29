#!/usr/bin/env python3
"""Round w30, fifteenth round: an undo note says the key that undoes it.

Run from the tree root. It edits app-1 in place; the prep then relinks the bundle.

Measured on main: removing a queue row paints "Removed from queue" and an "Undo (Alt+Z)" chip. The note's words are the live
region (role=status, aria-live=polite, aria-atomic=true - round 14030), so a screen reader hears the sentence and nothing else;
the chip is a button at the end of the body that Tab does not reach (measured: not within 40 presses from the Remove button,
and round 3494 records the same). Alt+Z is the working path (measured: the row comes back), and the app already names the key in
its own sentences elsewhere ("...press Alt+Z to bring it back"), but not in an undo note.

So the note's own sentence names the key: "Removed from queue - press Alt+Z to undo." One write into the live region, no second
announcement, and a sighted reader learns the shortcut too. The chip keeps its label and its click.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-undo-said: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

MARK = 'Round w30 (undo is announced)'
if MARK in s:
    print('w30-undo-said: already applied')
    sys.exit(0)

ANCHOR = 'function toastUndo(msg, undoFn, doneMsg) {'
if s.count(ANCHOR) != 1:
    sys.exit('w30-undo-said: the toastUndo anchor is not unique (%d)' % s.count(ANCHOR))

HELPER = ('/* Round w30 (undo is announced): the note\'s words are the live region, and the Undo chip is a button at the end of\n'
    '     the body that Tab does not reach - so a screen reader heard "Removed from queue" and never learned that an undo\n'
    '     existed or that Alt+Z reaches it. The sentence names the key now, in one write, the way the app already names it in\n'
    '     its own notes ("...press Alt+Z to bring it back"). The chip keeps its label and its click. */\n'
    '  function vpUndoKeySaid(msg) {\n'
    '    var said = String(msg || "");\n'
    '    var hint = T("press Alt+Z to undo");\n'
    '    if (said.indexOf(hint) >= 0) return said;\n'
    '    return said.replace(/[.\\u00b7]\\s*$/, "") + " - " + hint + ".";\n'
    '  }\n'
    '  ')
s = s.replace(ANCHOR, HELPER + ANCHOR, 1)

PAINT_OLD = '    toast(msg, 10000, { now: true });\n    return attachUndo9075(msg, undoFn, doneMsg);'
PAINT_NEW = '    toast(vpUndoKeySaid(msg), 10000, { now: true });\n    return attachUndo9075(msg, undoFn, doneMsg);'
if s.count(PAINT_OLD) != 1:
    sys.exit('w30-undo-said: the paint line is not unique (%d)' % s.count(PAINT_OLD))
s = s.replace(PAINT_OLD, PAINT_NEW, 1)

QUEUED = [('msg: msg, ms: 10000', 'msg: vpUndoKeySaid(msg), ms: 10000'),
          ('msg: offer14265.msg, ms: 10000', 'msg: vpUndoKeySaid(offer14265.msg), ms: 10000')]
for old_q, new_q in QUEUED:
    if s.count(old_q) != 1:
        sys.exit('w30-undo-said: expected one queued undo note %r, found %d' % (old_q, s.count(old_q)))
    s = s.replace(old_q, new_q, 1)

TR_OLD = '    "Undo (Alt+Z)": ['
if s.count(TR_OLD) != 1:
    sys.exit('w30-undo-said: the translation anchor is not unique (%d)' % s.count(TR_OLD))
i = s.find(TR_OLD)
j = s.find('\n', s.find(']', i))
TR_NEW = ',\n    // Round w30: the undo note names the key in its own sentence, so the live region says it too.\n' \
    + '    "press Alt+Z to undo": ["Alt+Z दबाकर पहले जैसा करें", "Alt+Z દબાવીને પાછું લાવો"]'
s = s[:j] + TR_NEW + s[j:]

open(path, 'w', encoding='utf-8').write(s)
print('w30-undo-said: sentence, helper and translation added')

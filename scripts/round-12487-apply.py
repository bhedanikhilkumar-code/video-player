#!/usr/bin/env python3
"""Round 12487 (worker 19): clearing the Restore points row says what it costs, on the row, at the moment of the second tap.

Round 12473 gave the two list stores a second-tap warning and a line naming the restore points as where a copy comes from. The
Restore points row itself was left on the plain "Tap again to clear" - and it is the one row whose clear destroys the net that
makes every other clear recoverable. The card also tells a person to clear the biggest entry first, which is that row.

Its armed chip now reads "Tap again to clear for good" and the line says what goes: "Clearing this removes every restore point -
the copies that make a restore undoable." The line sits on the row's own arming, not in the card's hint, because the hint is
read once and the row is read at the second tap."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('        var listStore12473 = it[0] === "vp-library.v1" || it[0] === "vp-playlists.v1";',
     '        var listStore12473 = it[0] === "vp-library.v1" || it[0] === "vp-playlists.v1";\n'
     '        // Round 12487 (worker 19): the restore points row loses the net the other rows are recovered from, so it arms the\n'
     '        // same way and says what goes.\n'
     '        var rpStore12487 = it[0] === "vp-restorepoints.v1";',
     'the store test')

must('cl.textContent = armed ? (listStore12473 ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");',
     'cl.textContent = armed ? ((listStore12473 || rpStore12487) ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");',
     'the chip label')

must('cl.setAttribute("aria-label", (armed ? (listStore12473 ? T("Tap again to clear for good") : T("Tap again to clear")) + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     'cl.setAttribute("aria-label", (armed ? ((listStore12473 || rpStore12487) ? T("Tap again to clear for good") : T("Tap again to clear")) + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     'the accessible name')

must('            if (listStore12473 && hint) hint.textContent = T("Clearing this cannot be undone. Restore points can keep a copy - save one first.");',
     '            if (rpStore12487 && hint) hint.textContent = T("Clearing this removes every restore point - the copies that make a restore undoable.");\n'
     '            else if (listStore12473 && hint) hint.textContent = T("Clearing this cannot be undone. Restore points can keep a copy - save one first.");',
     'the card line')

must('    "Tap again to clear for good":',
     '    "Clearing this removes every restore point - the copies that make a restore undoable.": ["इसे मिटाने से सारे रिस्टोर पॉइंट हट जाएंगे - वही कॉपी जो रिस्टोर को वापस लौटाने लायक बनाती है.", "આને કાઢી નાખવાથી બધા રિસ્ટોર પોઇન્ટ જતા રહેશે - એ જ નકલ જે રિસ્ટોરને પાછું વાળવા લાયક બનાવે છે."],\n'
     '    "Tap again to clear for good":',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12487 - the restore points clear says what it removes"
NOTE_TEXT = NOTE_HEAD + """

Round 12473 gave the two list stores a second-tap warning and a line pointing at the restore points as where a copy comes from.
The Restore points row itself was left on the plain "Tap again to clear" - and it is the one row whose clear destroys the net
that makes every other clear and restore recoverable. The card also tells a person to clear the biggest entry first, which is
exactly that row.

Its armed chip now reads "Tap again to clear for good", in the label and the accessible name, and arming it puts the line on the
card: "Clearing this removes every restore point - the copies that make a restore undoable." The line sits on that row's own
arming rather than in the card's hint, because the hint is read once and the row is read at the moment of the second tap.

Proved by driving it: tests/round12487-the-restore-points-clear-says-what-goes.browser.cjs arms the restore-points row and
asserts the label, the accessible name and the line; asserts one tap changes nothing; asserts the library row still carries its
own sentence and not this one; and asserts a settings row is untouched. On the tree before this round it fails by name - the
armed chip reads "Tap again to clear".

Also recorded: the bin's collision case, which was an open item, is closed and behaves well. Deleted a Watch later row, put the
same video back into the list, then pressed Restore in the bin: one row in the list, the bin entry still there, and the toast
"Already in that list." - no duplicate, and a sentence rather than a silent nothing. That is what a restore should do when the
row is already there.
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)
print('applied the restore-points clear round ->', name)

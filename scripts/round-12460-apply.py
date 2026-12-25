#!/usr/bin/env python3
"""Round 12460 (worker 19): a restore point's safety net must exist before the restore replaces anything.

The card promises "Your current lists are saved as a restore point first". add('before', false) writes that point and returns
-2 when the store refuses it - and the restore went ahead anyway: with the write refused, a person's queue and favourites were
replaced by the point and their newer rows were gone, with no message and no safety point to bring them back. The restore now
stops when the safety point cannot be written, and says why."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must("    add('before',false);lib.queue=q;lib.favs=f;lib.later=l;",
     "    // Round 12460 (worker 19): the confirm says the current lists are saved first, so that save has to land before the\n"
     "    // point replaces them. add() returns -2 when the store refuses the write; the restore then stops rather than\n"
     "    // replacing a list whose safety copy does not exist.\n"
     "    var okBefore12460 = add('before', false);\n"
     "    if (okBefore12460 === -2) { $('rpMsg').textContent = T('Could not save your current lists first, so nothing was restored.'); return; }\n"
     "    lib.queue=q;lib.favs=f;lib.later=l;", 'the restore write-back')

must('    "Lists restored.": ["लिस्ट वापस आ गईं.", "યાદી પાછી આવી ગઈ."],',
     '    "Lists restored.": ["लिस्ट वापस आ गईं.", "યાદી પાછી આવી ગઈ."],\n'
     '    "Could not save your current lists first, so nothing was restored.": ["मौजूदा लिस्ट पहले सेव नहीं हो सकी, इसलिए कुछ भी वापस नहीं लाया गया.", "તમારી હાલની યાદી પહેલાં સેવ થઈ શકી નહીં, તેથી કંઈ પણ પાછું લાવ્યું નથી."],',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12460 - the restore stops when its safety point cannot be saved"
NOTE_TEXT = NOTE_HEAD + """

The restore-point card promises, in its own confirmation, "Restore the lists from this point? Your current lists are saved as
a restore point first." The safety point is written by add('before', false), which returns -2 when the store refuses the write -
and the restore replaced the four lists anyway.

Measured before the fix: saved a point holding queue [Q1], favourites [F1], Watch later [L1] and playlist PL1; added Q2 and F2;
made the write of vp-restorepoints.v1 throw a QuotaExceededError; pressed Restore and confirmed. The lists came back as [Q1] and
[F1] - Q2 and F2 gone - no safety point existed, and the card said "Lists restored." as if nothing were wrong. The person had
been told their lists were safe one click earlier.

The restore now checks the result of that save and stops when it fails, with the card saying "Could not save your current lists
first, so nothing was restored." Nothing else about the card changes: a restore is still a replace, which is what the word and
the confirmation both say, and the safety point still makes a restore undoable when it can be written.

Proved by driving it: tests/round12460-the-restore-stops-without-its-safety-point.browser.cjs stubs setItem for the restore-point
store, confirms a restore, and asserts the favourites and queue are untouched and the card says why. On the tree before this
round it fails by name - "the favourites are untouched when the safety point cannot be saved", with the app reporting
"Lists restored." over a replaced list.

Also recorded, so the next lane does not re-open it: the card's standing sentence does not say replace; only the confirmation
does. That is a considered decision - Restore means replace, and one click before the lists change is the right place for a
destructive warning - not a wording round.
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
print('applied the safety-point round ->', name)

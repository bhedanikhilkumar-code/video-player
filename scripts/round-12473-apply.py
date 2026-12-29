#!/usr/bin/env python3
"""Round 12473 (worker 19): the storage card's second tap says, on screen, that clearing cannot be undone and where a copy can
come from.

The card's own hint says "Clearing is permanent - export a backup first", but the chip that does the clearing says only "Tap
again to clear" - and for the two list stores (the library and the playlists) that second tap destroys every row added since
the last restore point. The code comment at the handler says "permanent, with no undo"; the person never reads that.

For those two rows only, the armed chip now reads "Tap again to clear for good" and the card's hint names the restore points as
the way to keep a copy. The other rows are settings and caches where permanent is the right answer and the extra words would be
noise."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('        var armed = arm298 === it[0];\n        cl.textContent = armed ? T("Tap again to clear") : T("Clear");',
     '        var armed = arm298 === it[0];\n'
     '        // Round 12473 (worker 19): the two stores that hold the person\'s lists say what the second tap costs, on screen\n'
     '        // and on the chip itself; the rest are settings and caches where "permanent" is the whole story.\n'
     '        var listStore12473 = it[0] === "vp-library.v1" || it[0] === "vp-playlists.v1";\n'
     '        cl.textContent = armed ? (listStore12473 ? T("Tap again to clear for good") : T("Tap again to clear")) : T("Clear");',
     'the chip label')

must('        cl.setAttribute("aria-label", (armed ? T("Tap again to clear") + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     '        cl.setAttribute("aria-label", (armed ? (listStore12473 ? T("Tap again to clear for good") : T("Tap again to clear")) + " " : T("Clear {k}").replace("{k}", "")) .trim() + " " +',
     'the chip accessible name')

must('          if (arm298 !== it[0]) { arm298 = it[0]; paint298s(); return; }',
     '          if (arm298 !== it[0]) {\n'
     '            arm298 = it[0]; paint298s();\n'
     '            if (listStore12473 && hint) hint.textContent = T("Clearing this cannot be undone. Restore points can keep a copy - save one first.");\n'
     '            return;\n'
     '          }',
     'the arming branch')

must('    "Tap again to clear all frames.":',
     '    "Tap again to clear for good": ["पक्का मिटाने के लिए फिर टैप करें", "ચોક્કસ કાઢી નાખવા ફરી ટૅપ કરો"],\n'
     '    "Clearing this cannot be undone. Restore points can keep a copy - save one first.": ["इसे मिटाना वापस नहीं होगा. रिस्टोर पॉइंट एक कॉपी रख सकते हैं - पहले एक सेव करें.", "આને કાઢી નાખવું પાછું નહીં થાય. રિસ્ટોર પોઇન્ટ એક નકલ રાખી શકે છે - પહેલાં એક સેવ કરો."],\n'
     '    "Tap again to clear all frames.":',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12473 - the second tap on a list store says what it costs"
NOTE_TEXT = NOTE_HEAD + """

The storage card's hint already said "Clearing is permanent - export a backup first", and the handler's comment said
"permanent, with no undo" - but the chip that actually does it said only "Tap again to clear", and the row above it is named
"Library (lists and history)". Measured: with the queue holding Q1, Q2 and Q3 and the only restore point holding Q1, clearing
vp-library.v1 left the store empty and the point still holding Q1 - Q2 and Q3 gone, nothing said, nothing to go back to.

For the two stores that hold the person's lists (vp-library.v1 and vp-playlists.v1) the armed chip now reads "Tap again to
clear for good" - in the visible label and in the accessible name - and arming it puts a line on the card: "Clearing this
cannot be undone. Restore points can keep a copy - save one first." The other six rows keep the plain second tap: they are
settings and caches where permanent is the whole story, and the extra line there would be noise.

No restore point is taken before a clear, deliberately: a person clearing to free space would have the same data written
straight back into a point, and nothing would be freed. The sentence is the whole fix - it tells them the net exists and how to
use it before they need it.

Proved by driving it: tests/round12473-the-second-tap-says-what-it-costs.browser.cjs arms the library chip and asserts the
label, the accessible name and the card's line; arms a settings row and asserts the plain wording and no restore-point line;
asserts one tap changes nothing; then stubs removeItem to throw and asserts the store survives and the card says it is still
stored rather than claiming a clear. On the tree before this round it fails by name - the armed chip reads "Tap again to clear".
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
print('applied the clear-warning round ->', name)

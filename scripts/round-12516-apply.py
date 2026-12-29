#!/usr/bin/env python3
"""Round 12516 (worker 19): the two removal cards put both stores back when one of them refuses.

Both the unavailable-video removal and the extra-copies removal take a snapshot, write the library and the playlists, and already
say "Could not save" when either write fails - but they left the half in place (library cleaned, playlists not) and still offered
the Undo toast, which is a toast about a removal that only half happened. Both now put both stores back from the snapshot they
already keep, say nothing was changed, and offer no undo."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


# A: the unavailable-video removal (keeps hist in its snapshot)
must("    var n=found.length;found=[];var okLib7440_5 = saveLib();var okPl7440_5 = savePlaylists();renderLib();renderPlaylists();doneMsg='';paint(true);",
     "    var n=found.length;found=[];var okLib7440_5 = saveLib();var okPl7440_5 = savePlaylists();\n"
     "    // Round 12516 (worker 19): a refused write used to leave the library cleaned and the playlists not, and the Undo toast\n"
     "    // below still offered itself. Both stores go back from the snapshot this function already keeps.\n"
     "    if (okLib7440_5 === false || okPl7440_5 === false) {\n"
     "      lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;lib.hist=snap.hist;playlists.splice(0,playlists.length);(snap.playlists||[]).forEach(function(p2){playlists.push(p2);});\n"
     "      try { saveLib(); } catch (eBack1) {}\n"
     "      try { savePlaylists(); } catch (eBack2) {}\n"
     "      renderLib();renderPlaylists();doneMsg='';setDv(T('Could not save - nothing was removed. Free some space or allow storage for this site, then try again.'));paint(true);return;\n"
     "    }\n"
     "    renderLib();renderPlaylists();doneMsg='';paint(true);",
     'the unavailable-video removal')

# B: the extra-copies removal
must("qPos=curId?lib.queue.findIndex(function(x){return x.id===curId;}):-1;var n=Object.keys(drop).length;var okLib7440_6 = saveLib();var okPl7440_6 = savePlaylists();renderLib();renderPlaylists();paint();",
     "qPos=curId?lib.queue.findIndex(function(x){return x.id===curId;}):-1;var n=Object.keys(drop).length;var okLib7440_6 = saveLib();var okPl7440_6 = savePlaylists();\n"
     "    // Round 12516 (worker 19): same shape as the unavailable-video removal - both stores go back, and no undo is offered for\n"
     "    // a removal that did not land.\n"
     "    if (okLib7440_6 === false || okPl7440_6 === false) {\n"
     "      lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;playlists.splice(0,playlists.length);(snap.playlists||[]).forEach(function(p3){playlists.push(p3);});\n"
     "      try { saveLib(); } catch (eBack3) {}\n"
     "      try { savePlaylists(); } catch (eBack4) {}\n"
     "      renderLib();renderPlaylists();$('rtMsg').textContent = T('Could not save - nothing was removed. Free some space or allow storage for this site, then try again.');paint();return;\n"
     "    }\n"
     "    renderLib();renderPlaylists();paint();",
     'the extra-copies removal')

must('    "Could not save - the browser would not store it.',
     '    "Could not save - nothing was removed. Free some space or allow storage for this site, then try again.": ["सेव नहीं हो सका - कुछ भी नहीं हटाया गया. थोड़ी जगह खाली करें या इस साइट के लिए स्टोरेज चालू करें, फिर कोशिश करें.", "સેવ થઈ શક્યું નહીં - કંઈ પણ કાઢ્યું નથી. થોડી જગ્યા ખાલી કરો કે આ સાઇટ માટે સ્ટોરેજ ચાલુ કરો, પછી ફરી પ્રયાસ કરો."],\n'
     '    "Could not save - the browser would not store it.',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12516 - the removals put both stores back"
NOTE_TEXT = NOTE_HEAD + """

The unavailable-video removal and the extra-copies removal both take a snapshot, write the library and the playlists, and
already say "Could not save" when either write fails. What they did not do was put back the half that landed: with the playlist
store refusing, the extra-copies removal emptied the queue, kept the favourite, and still offered the Undo toast - a toast about
a removal that only half happened.

Both now put both stores back from the snapshot they already keep, say "Could not save - nothing was removed", and return before
the undo toast is offered. Each site has its own assertion, not one that covers whichever runs first.

Proved by driving the extra-copies removal: tests/round12516-the-removals-put-both-stores-back.browser.cjs seeds two
lists holding the same long title, stubs the playlist store to refuse, presses Keep one, and asserts both stores are put back, the
card says nothing was removed, and no undo is offered. On the tree before this round it fails by name with the queue emptied and
the favourite kept.

The unavailable-video removal's assertion is a pin on the code rather than a drive: reaching it needs YouTube's availability
check to answer, which is a network fixture this harness does not have. The pin asserts the handler reads both verdicts, says
nothing was removed, and returns before the toast - and the note says it is a pin so nobody reads it as proof by driving.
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
print('applied the two-removals round ->', name)

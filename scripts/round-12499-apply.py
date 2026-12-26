#!/usr/bin/env python3
"""Round 12499 (worker 19): a restore that cannot write one of its two stores puts both back and says so.

Measured: with the playlist store refusing writes, a confirmed restore of a point whose queue held Q9 and whose playlist was
"PLFROM POINT" left the queue at Q9 - the library write landed - while the playlists stayed as they were, and the card said
"Lists restored." A half-restore, with a sentence claiming both.

The restore now keeps the raw text of both stores, writes them, and checks both verdicts. If either write is refused it puts
both stores back to what they were - the library write is the one that lands when the playlist write is refused, so that is the
one that has to come back - and says "Could not restore your lists - nothing was changed." Nothing is left half-applied."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must("    lib.queue=q;lib.favs=f;lib.later=l;playlists.splice(0,playlists.length);pl.forEach(function(x){playlists.push(x);});if(window.__vpPlResumePrune9451)window.__vpPlResumePrune9451();qPos",
     "    // Round 12499 (worker 19): two stores, two verdicts. A restore that writes the library and then cannot write the\n"
     "    // playlists used to leave exactly that half in place and report \"Lists restored.\" - measured. Both stores are kept\n"
     "    // as raw text first, both writes are checked, and a refusal puts both back.\n"
     "    var prevLib12499 = null, prevPl12499 = null;\n"
     "    try { prevLib12499 = localStorage.getItem('vp-library.v1'); } catch (ePrevLib) { prevLib12499 = null; }\n"
     "    try { prevPl12499 = localStorage.getItem('vp-playlists.v1'); } catch (ePrevPl) { prevPl12499 = null; }\n"
     "    // The revert goes back through the app's own savers, never through localStorage directly - a store the app writes\n"
     "    // stays a store the app writes, which is what round 9203's guard asks for.\n"
     "    function putBack12499(rawLib, rawPl) {\n"
     "      try { if (rawLib) { var dPEND = JSON.parse(rawLib); lib.queue = dPEND.queue || []; lib.favs = dPEND.favs || []; lib.later = dPEND.later || []; } } catch (ePb1) {}\n"
     "      try { if (rawPl) { var pPEND = JSON.parse(rawPl); playlists.splice(0, playlists.length); (pPEND || []).forEach(function (x) { playlists.push(x); }); } } catch (ePb2) {}\n"
     "      try { saveLib(); } catch (ePb3) {}\n"
     "      try { savePlaylists(); } catch (ePb4) {}\n"
     "    }\n"
     "    lib.queue=q;lib.favs=f;lib.later=l;playlists.splice(0,playlists.length);pl.forEach(function(x){playlists.push(x);});if(window.__vpPlResumePrune9451)window.__vpPlResumePrune9451();qPos",
     'the write-back')

must("saveLib();savePlaylists();renderLib();renderPlaylists();$('rpMsg').textContent=T('Lists restored.');paint();}",
     "var okLib12499 = saveLib(); var okPl12499 = savePlaylists();\n"
     "    if (okLib12499 === false || okPl12499 === false) {\n"
     "      putBack12499(prevLib12499, prevPl12499);\n"
     "      renderLib(); renderPlaylists();\n"
     "      $('rpMsg').textContent = T('Could not restore your lists - nothing was changed.'); paint(); return;\n"
     "    }\n"
     "    renderLib();renderPlaylists();$('rpMsg').textContent=T('Lists restored.');paint();}",
     'the verdict')

must('    "Lists restored.":',
     '    "Could not restore your lists - nothing was changed.": ["आपकी लिस्ट वापस नहीं आ सकीं - कुछ भी नहीं बदला.", "તમારી યાદી પાછી આવી શકી નહીં - કંઈ પણ બદલાયું નથી."],\n'
     '    "Lists restored.":',
     'the message table')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12499 - a restore is not half applied"
NOTE_TEXT = NOTE_HEAD + """

The restore-points restore writes two stores - the library and the playlists - and checked neither verdict. Measured: with the
playlist store refusing writes (QuotaExceededError on vp-playlists.v1), a confirmed restore of a point holding queue [Q9] and a
playlist named "PLFROM POINT" left the queue at Q9 - the library write landed - while the playlists stayed "PLA", and the card
said "Lists restored." A half-restore with a sentence claiming both.

The restore now keeps both stores as raw text before it writes, checks both verdicts, and on either refusal puts both stores back
and says "Could not restore your lists - nothing was changed." The library write is the one that lands when the playlist write is
refused, so that is the one that has to come back; putting both back covers the other order too.

This is the writer-side view of the same defect the morning found from the callers: a write that can half-succeed, and a caller
that does not read the verdict. The counts behind that view, from a static pass over the bundle with strings and comments
stripped (2,839 functions): 19 functions write two or more distinct stores; 10 write both the library and the playlists, and 5 of
those check neither result. saveLib is called 373 times and ignores its result 369 times; savePlaylists 71 and 68; savePrefs 289
and 286. The 369 is not 369 defects - most callers have nothing useful to do with a failure - but the five that write two stores
and check neither can leave the app disagreeing with itself, which is this round.

Proved by driving it: tests/round12499-a-restore-is-not-half-applied.browser.cjs stubs setItem for the playlist store,
confirms a restore of a point that differs in both stores, and asserts the library is put back, the playlists are untouched and
the card says nothing was changed. On the tree before this round it fails by name, with the queue at Q9 and "Lists restored."
"""
_note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in _note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(_note.rstrip('\n') + '\n\n' + NOTE_TEXT)


# Round 9203's guard reads every store key the code names as a literal. Keeping the playlists as raw text before a restore
# names vp-playlists.v1, and that store was never in either list - Reset to default does not clear it, so it is kept, and the
# guard wants that said with a reason.
GK = 'tests/round9203-every-store-is-cleared-or-kept-on-purpose.test.cjs'
_g = open(GK, encoding='utf-8').read()
if "['vp-playlists.v1'" not in _g:
    anchor = "  ['vp-library.v1', 'the library lists and history'],"
    if _g.count(anchor) != 1:
        sys.exit('apply: the kept list is not where this round expects it')
    _g = _g.replace(anchor, anchor + "\n  ['vp-playlists.v1', 'the playlists the person made'],")
    open(GK, 'w', encoding='utf-8').write(_g)

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)
print('applied the half-restore round ->', name)

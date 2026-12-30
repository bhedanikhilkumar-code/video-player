#!/usr/bin/env python3
"""Round 12502 (worker 19): restoring a single list reads both verdicts, like the full restore does.

restoreOne482 restores one list from a point - the playlists, or the queue, favourites or Watch later. In both branches it
ignored the safety point's verdict and the store write's verdict, then said "Lists restored." Rounds 12460 and 12499 fixed
exactly that in the full restore; this is the same handler one door along.

Both branches now stop when the safety point cannot be written, and put the one store they write back when its write is
refused, saying "Could not restore your lists - nothing was changed." The revert goes through the app's own savers."""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


# branch 1: the playlists
must("        add('before',false);var pl=(p.d.playlists||[]).filter(function(x){return x&&typeof x.name==='string'&&Array.isArray(x.items);});playlists.splice(0,playlists.length);pl.forEach(function(x){playlists.push(x);});if(window.__vpPlResumePrune9451)window.__vpPlResumePrune9451();savePlaylists();renderPlaylists();$('rpMsg').textContent=T('Lists restored.');paint();});",
     "        // Round 12502 (worker 19): the safety point and the write are both read here, as in the full restore (12460, 12499).\n"
     "        if (add('before', false) === -2) { $('rpMsg').textContent = T('Could not save your current lists first, so nothing was restored.'); return; }\n"
     "        var prevPl12502 = null; try { prevPl12502 = localStorage.getItem('vp-playlists.v1'); } catch (ePrevPl) { prevPl12502 = null; }\n"
     "        var pl=(p.d.playlists||[]).filter(function(x){return x&&typeof x.name==='string'&&Array.isArray(x.items);});playlists.splice(0,playlists.length);pl.forEach(function(x){playlists.push(x);});if(window.__vpPlResumePrune9451)window.__vpPlResumePrune9451();\n"
     "        var okPl12502 = savePlaylists();\n"
     "        if (okPl12502 === false) {\n"
     "          try { if (prevPl12502) { var pBack12502 = JSON.parse(prevPl12502); playlists.splice(0, playlists.length); (pBack12502 || []).forEach(function (x) { playlists.push(x); }); } } catch (eBackPl) {}\n"
     "          try { savePlaylists(); } catch (eBackSave) {}\n"
     "          renderPlaylists(); $('rpMsg').textContent = T('Could not restore your lists - nothing was changed.'); paint(); return;\n"
     "        }\n"
     "        renderPlaylists();$('rpMsg').textContent=T('Lists restored.');paint();});",
     'the playlist branch')

# branch 2: the queue, favourites or Watch later
must("      add('before',false);\n      // Round 7405: the queue was swapped",
     "      // Round 12502 (worker 19): the safety point and the write are both read here, as in the full restore (12460, 12499).\n"
     "      if (add('before', false) === -2) { $('rpMsg').textContent = T('Could not save your current lists first, so nothing was restored.'); return; }\n"
     "      var prevLib12502 = null; try { prevLib12502 = localStorage.getItem('vp-library.v1'); } catch (ePrevLib) { prevLib12502 = null; }\n"
     "      // Round 7405: the queue was swapped",
     'the list branch head')

must("      saveLib();renderLib();$('rpMsg').textContent=T('Lists restored.');paint();});\n  }\n  function restore(p){var",
     "      var okLib12502 = saveLib();\n"
     "      if (okLib12502 === false) {\n"
     "        try { if (prevLib12502) { var lBack12502 = JSON.parse(prevLib12502); lib.queue = lBack12502.queue || []; lib.favs = lBack12502.favs || []; lib.later = lBack12502.later || []; } } catch (eBackLib) {}\n"
     "        try { saveLib(); } catch (eBackSaveLib) {}\n"
     "        renderLib(); $('rpMsg').textContent = T('Could not restore your lists - nothing was changed.'); paint(); return;\n"
     "      }\n"
     "      renderLib();$('rpMsg').textContent=T('Lists restored.');paint();});\n  }\n  function restore(p){var",
     'the list branch write')


NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12502 - a single-list restore reads its verdicts"
NOTE_TEXT = NOTE_HEAD + """

restoreOne482 restores one list from a point - the queue, favourites or Watch later in one branch, the playlists in the other.
Both branches ignored the safety point's verdict and the store write's verdict, then said "Lists restored." Rounds 12460 and
12499 fixed exactly that in the full restore; this is the same handler one door along.

Both branches now stop when the safety point cannot be written ("Could not save your current lists first, so nothing was
restored."), and put back the one store they write when its write is refused ("Could not restore your lists - nothing was
changed."). The revert goes through the app's own savers, not through localStorage, for the reason round 9203's guard asks for.

Proved by driving it: tests/round12502-one-list-restore-reads-its-verdicts.browser.cjs opens the peek on a point, presses
"Only this list - Restore one list from a restore point: Queue", confirms, and with the library store refusing writes asserts
the queue is untouched and the card says nothing was changed. On the tree before this round it fails by name, with the card
saying "Lists restored." over a queue that never changed.

Not driven, and said plainly: the playlists branch. The peek offers per-list restores for the queue and favourites only - a point
that carries a playlist gets no Playlists chip - so that branch cannot be reached from the UI, and its two lines are a rule-level
fix with the same shape as the branch that was proved.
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
print('applied the single-list restore round ->', name)

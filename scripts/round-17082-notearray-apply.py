#!/usr/bin/env python3
# 17082 (w11): the remove-everywhere guard reads its note the way the app writes it.
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17082'
P = 'tests/round14859-remove-everywhere-writes-the-playlists.browser.cjs'
OLD1 = "  assert.ok(after.notes.includes(EVERYWHERE), 'and the note says exactly what happened: ' + JSON.stringify(after.notes));"
NEW1 = ("  /* Round " + NUM + " (w11): this read the note list with Array.includes, an exact match on a whole note. Round 16530 gave the\n"
        "     undo note its hint, so the note is now \"Removed everywhere - press Alt+Z to undo.\" and the exact match stopped finding\n"
        "     it - the guard failed on the base for every lane's sample while the app was saying exactly what happened. The note is\n"
        "     read as a phrase inside a note now, which is what the sentence was always meant to check. */\n"
        "  assert.ok(saysOneOf(after.notes, EVERYWHERE), 'and the note says exactly what happened: ' + JSON.stringify(after.notes));")
OLD2 = "  assert.ok(refused.notes.includes(REFUSED), 'and the note names what was left behind: ' + JSON.stringify(refused.notes));"
NEW2 = "  assert.ok(saysOneOf(refused.notes, REFUSED), 'and the note names what was left behind: ' + JSON.stringify(refused.notes));"
ANCHOR = "const REFUSED = 'Removed everywhere except the playlists - the browser refused that save.';"
HELPER = (ANCHOR + "\n"
          "// Round " + NUM + " (w11): the app's undo notes carry a hint after the sentence (16530), which also takes the sentence's own\n"
          "// full stop, so a note is checked as a phrase inside a note with its trailing period dropped - not as the whole note.\n"
          "const saysOneOf = (notes, phrase) => { const p = String(phrase).replace(/\\.$/, ''); return (notes || []).some((n) => String(n).indexOf(p) >= 0); };")
t = io.open(P, encoding='utf8').read()
if 'saysOneOf' in t:
    print('apply: ' + P + ' already reads the note as a phrase')
else:
    for old in (ANCHOR, OLD1, OLD2):
        if t.count(old) != 1:
            print('apply: REFUSED - anchor in %d places: %s' % (t.count(old), old[:60])); sys.exit(3)
    t = t.replace(ANCHOR, HELPER).replace(OLD1, NEW1).replace(OLD2, NEW2)
    io.open(P, 'w', encoding='utf8', newline='\n').write(t)
    print('apply: ' + P + ' reads the note as a phrase')
sys.exit(0)

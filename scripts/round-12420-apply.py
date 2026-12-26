#!/usr/bin/env python3
"""Round 12420 (worker 19): repair. Round 12414 renamed fourteen call sites to vpAddedSince12414 while the helper kept the
name vpAddedSincePEND, so all fourteen replace-the-queue undos threw a ReferenceError before they could offer Undo. Rename
the call sites to the helper that exists."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

n = s.count('vpAddedSince12414(')
if n != 14:
    sys.exit('apply: expected fourteen broken call sites, found %d' % n)
s = s.replace('vpAddedSince12414(', 'vpAddedSincePEND(')

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12420 - the repair: fourteen replace undos threw before they could offer Undo'
NOTE_TEXT = NOTE_HEAD + """

Round 12414 fixed the replace-the-queue family and broke it in the same commit. Its apply script renamed the call sites to
vpAddedSince12414 and the helper kept the name vpAddedSincePEND, so all fourteen undos raised a ReferenceError the moment
they ran: the queue was replaced, the save succeeded, and the line that offers Undo was never reached. Nothing about the
queue's contents looked wrong, which is why it read as "the play note stole the Undo" until a probe showed the handler
never called toastUndo at all.

The fix renames the fourteen call sites to the helper that exists (vpAddedSincePEND), because the helper is the thing that
works and one name is cheaper to change than a definition plus ten call sites from round 12309.

The check that matters more than the fix: tests/12420ING-every-vp-helper-is-defined.test.cjs collects every vp* name the
bundles and the page call, and every vp* name they define as a function, a var or a window assignment, and fails naming the
ones that are called and never defined. It is generic - it knows nothing about any round - and it would have caught this on
the commit that made it. Bitten by putting one call back: it fails naming vpAddedSince12414.

The driven guard is the site itself: seed favourites B, C, D and queue [A] with A playing, press Shuffle play, queue a row
from a second tab, press Undo, and the queue is [A, E] - the previous queue back with the row queued since at the end. That
guard also fails on the broken bundle, with no Undo button to press, which is the symptom a person saw.

Correcting the record: my earlier report said the play note destroyed the Undo toast. That was wrong, and the guard I wrote
for it changed nothing. The Undo was never offered because the handler threw.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 12420 (repair) ->', name, '| renamed', n)

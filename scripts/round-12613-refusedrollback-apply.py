#!/usr/bin/env python3
"""Round N (worker 19): the refused-removal rollback restores the way the undos do.

Round 12516 put the library and the playlists back by writing the snapshot into them when a removal's save was refused. That is
the pattern round 12438 removed from the two multi-store undos, because a snapshot write drops what another tab added since -
and tests/round12438-the-multi-store-undos-merge-every-store.test.cjs still forbids it, so the guard has been red on main since
12516 landed.

In a refused write the lists this function just filtered are a subset of the snapshot it kept, and vpMergeList12438 walks the
snapshot first, so the merge restores exactly the snapshot, in the same order, and keeps anything that arrived from another tab.
"""
import glob, hashlib, os, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must('      lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;lib.hist=snap.hist;playlists.splice(0,playlists.length);(snap.playlists||[]).forEach(function(p2){playlists.push(p2);});',
     '      // Round 12613 (worker 19): the restore the undos use, so nothing here writes a snapshot back. The filtered lists are a\n'
     '      // subset of the snapshot and vpMergeList12438 walks the snapshot first, so this is the snapshot, in its own order.\n'
     '      vpRestoreMulti12438(snap);',
     'the unavailable-video rollback')

must('      lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;playlists.splice(0,playlists.length);(snap.playlists||[]).forEach(function(p3){playlists.push(p3);});',
     '      // Round 12613 (worker 19): same restore as the unavailable-video removal - one helper, no snapshot write.\n'
     '      vpRestoreMulti12438(snap);',
     'the playing-video rollback')

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = "## Round 12613 - a refused removal restores the way the undos do"
NOTE_TEXT = NOTE_HEAD + """

Round 12516 made the two removals put both stores back when the save was refused, and it did it by writing the snapshot into the
library and the playlists. That is exactly the shape round 12438 took out of the two multi-store undos - a snapshot write drops
whatever another tab added since - and the 12438 guard still forbids it. So the guard has been red on main since 12516 landed:
nine hours, nobody's to fix, which is the state this round ends.

Measured on clean main (git archive of origin/main, one bundle, so the guard's count pin reads 2): the third assertion fails with
"no multi-store undo writes the snapshots back any more", and the two sites it names are this lane's 12516 rollbacks.

Both go through vpRestoreMulti12438 now. It is the same result in this path, not a weaker one: a refused write leaves the lists
this function just filtered, which are a subset of the snapshot it kept, and vpMergeList12438 walks the snapshot first, so the
merge restores the snapshot exactly, in its own order, and keeps anything that arrived from another tab meanwhile.

Proved by the guard that was red: tests/round12438-the-multi-store-undos-merge-every-store.test.cjs fails by name on main and
passes here, and tests/round12516-the-removals-put-both-stores-back.browser.cjs stays green, so the rollback still puts both
stores back.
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
print('applied the refused-removal rollback round ->', name)

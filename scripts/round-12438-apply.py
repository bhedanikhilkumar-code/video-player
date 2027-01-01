#!/usr/bin/env python3
"""Round 12438 (worker 19): the two undos that restore four stores at once wrote every snapshot back, so anything another tab
added while the cleanup ran was lost - a favourite, a Watch later row, a history entry, a playlist item. The ruling: an Undo
must not silently drop something the person did. The queue keeps what arrived since by appending it; the three sets keep what
arrived since by adding what is missing, which for a set is the same thing without the order."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

ANCHOR = '  function vpQueueOrderWrite11240(list) {'
HELPER = '''  // Round 12438 (worker 19): the multi-store undos. Two cleanups restore the queue, favourites, Watch later, history and the
  // playlists from one snapshot, and writing those snapshots back dropped anything another tab added meanwhile. Each store is
  // restored to its snapshot and then keeps what arrived since: the queue appends it, the sets add what is missing.
  function vpMergeList12438(now, old) {
    var have = {}, out = [];
    (old || []).forEach(function (x) { if (x && x.id && !have[x.id]) { out.push(x); have[x.id] = 1; } });
    (now || []).forEach(function (x) { if (x && x.id && !have[x.id]) { out.push(x); have[x.id] = 1; } });
    return out;
  }
  function vpRestoreMulti12438(snap) {
    if (!snap) return;
    lib.queue = vpMergeList12438(lib.queue, snap.queue);
    lib.favs = vpMergeList12438(lib.favs, snap.favs);
    lib.later = vpMergeList12438(lib.later, snap.later);
    if (snap.hist) lib.hist = vpMergeList12438(lib.hist, snap.hist);
    var curPl = playlists.slice(), byName = {}, out = [];
    curPl.forEach(function (p) { if (p && typeof p.name === "string") byName[p.name] = p; });
    (snap.playlists || []).forEach(function (p) {
      var now = p && byName[p.name];
      p.items = vpMergeList12438(now ? now.items : [], p.items);
      out.push(p);
    });
    curPl.forEach(function (p) { if (p && !(p.name in byName && (snap.playlists || []).some(function (q) { return q.name === p.name; }))) out.push(p); });
    playlists.splice(0, playlists.length);
    out.forEach(function (p) { playlists.push(p); });
    qPos = curId ? lib.queue.findIndex(function (x) { return x.id === curId; }) : -1;
  }
''' + ANCHOR
if s.count(ANCHOR) != 1:
    sys.exit('apply: vpQueueOrderWrite11240 is not where this round expects it')
s = s.replace(ANCHOR, HELPER)


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


must("function(){lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;playlists.splice(0,playlists.length);snap.playlists.forEach(function(p){playlists.push(p);});qPos=curId?lib.queue.findIndex(function(x){return x.id===curId;}):-1;saveLib();savePlaylists();renderLib();renderPlaylists();paint();}",
     "function(){vpRestoreMulti12438(snap);saveLib();savePlaylists();renderLib();renderPlaylists();paint();}",
     'the extra-copies undo')
must("function(){lib.queue=snap.queue;lib.favs=snap.favs;lib.later=snap.later;lib.hist=snap.hist;playlists.splice(0,playlists.length);snap.playlists.forEach(function(p){playlists.push(p);});qPos=curId?lib.queue.findIndex(function(x){return x.id===curId;}):-1;saveLib();savePlaylists();renderLib();renderPlaylists();}",
     "function(){vpRestoreMulti12438(snap);saveLib();savePlaylists();renderLib();renderPlaylists();}",
     'the unavailable-videos undo')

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
NOTE_HEAD = '## Round 12438 - the multi-store undos keep what another tab added, in every store'
NOTE_TEXT = NOTE_HEAD + """

Two cleanups - "Unavailable videos removed" and "Keep one" on the repeated-titles card ("Extra copies removed") - restore the
queue, the favourites, Watch later, the history and the playlists from one snapshot. Writing those snapshots back dropped
anything another tab added while the cleanup ran, in any of the stores.

The ruling this round follows: an Undo must not silently drop something the person did, whichever store it is. So each store
is restored to its snapshot and then keeps what arrived since. The queue appends it; the three sets and the playlist items add
what is missing, which for a set is the same thing without the order - the shared helper vpMergeList12438 does both, and the
playlists keep their own fields and merge only their items.

Which stores are merged and which are restored whole: queue, favourites, Watch later, history and every playlist's items are
merged; a playlist that appeared since the cleanup is kept whole rather than dropped.

Proved by driving, and it is the only round this morning where a concurrent write in another store was driven: two favourites
with the same title, "Keep one" removes one copy, a second tab queues a row meanwhile, and the Undo puts the copy back while
keeping the row. On the base the same guard fails with the queue holding only [A] - the row queued since is gone.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied the multi-store round ->', name)

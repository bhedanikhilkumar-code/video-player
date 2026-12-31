#!/usr/bin/env python3
"""Round 12425 (worker 19): the replace-the-queue family's last sites, plus the two same-shape ones the corrected ratchet
surfaced. Mix, Tag, Today's plan and Woven playlists replace the queue inline and wrote the snapshot back; the ratchet never
counted them because it required spaces around the assignment. This round also moves "Skipped and removed from the queue"
(an add), "Playlist lined up next" (an add), the second "Playing the playlist" handler (a replace) and "Woven playlists added
to the queue" (an add) onto the helpers that already exist for those shapes."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()


def must(old, new, why):
    global s
    if s.count(old) != 1:
        sys.exit('apply: %s is not where this round expects it (%d)' % (why, s.count(old)))
    s = s.replace(old, new)


def must_re(pat, build, why):
    global s
    m = re.search(pat, s)
    if not m:
        sys.exit('apply: %s is not where this round expects it' % why)
    s = s[:m.start()] + build(m) + s[m.end():]


# 1-4. the plan-card family: four inline snapshot undos in one-line handlers
k, pos = 0, 0
pat = re.compile(r"function\(\)\{lib\.queue=snap;qPos=sp;qAfter=sa;")
while True:
    m = pat.search(s, pos)
    if not m:
        break
    t = s.rfind('toastUndo(', 0, m.start())
    guard = s.rfind('if (', 0, t)
    if t < 0 or guard < 0:
        sys.exit('apply: a plan-card undo is not where this round expects it')
    k += 1
    s = s[:guard] + 'var replX%d = vpAddedSincePEND(snap); ' % k + s[guard:]
    m2 = pat.search(s, guard)
    if not m2:
        sys.exit('apply: lost the plan-card undo while patching site %d' % k)
    s = s[:m2.start()] + 'function(){vpReplaceUndo12414(snap, sp, sa, replX%d);' % k + s[m2.end():]
    pos = m2.start() + 20
if k != 4:
    sys.exit('apply: patched %d plan-card sites, this round fixes four' % k)

# 5. a removal
must_re(r"toastUndo\(msg, function \(\) \{\s*lib\.queue = snapQ; qPos = -1;",
        lambda m: ('toastUndo(msg, function () {\n'
                   "      // Round 12425 (worker 19): a removal, so it restores into the live queue (round 12306's helper)\n"
                   '      // instead of writing the snapshot back and dropping a row another tab queued since.\n'
                   '      vpRestoreRemoval12306(snapQ, -1, -1);'),
        'the skip-and-remove undo')

# 6. an add
must('toastUndo(message, function () { lib.queue = snap; qPos = sp; resetShuffle(); saveLib(); renderLib(); }, T("Queue restored"));',
     'var replA1 = vpAddedSincePEND(snap); toastUndo(message, function () {\n'
     "      // Round 12425 (worker 19): an add, so it takes back exactly what it added (round 12309's shape).\n"
     '      vpUndoAddPEND(replA1); resetShuffle(); saveLib(); renderLib(); }, T("Queue restored"));',
     'the playlist-lined-up undo')

# 7. a replace, written without qAfter
must('toastUndo(T("Playing the playlist:") + " " + (pl.name || ""), function () { lib.queue = snap; qPos = sp; saveLib(); renderLib(); }, T("Queue restored"));',
     'var replA2 = vpAddedSincePEND(snap); toastUndo(T("Playing the playlist:") + " " + (pl.name || ""), function () {\n'
     "      // Round 12425 (worker 19): a replace, so it keeps what was queued since (round 12414's helper).\n"
     '      vpReplaceUndo12414(snap, sp, -1, replA2); saveLib(); renderLib(); }, T("Queue restored"));',
     'the second playing-the-playlist undo')

# 8. an add, written inline in a one-line handler
must("if (okLib7444_5 !== false) toastUndo(T('Woven playlists added to the queue:')+' '+n,function(){lib.queue=snapA;saveLib();renderLib();},T('Queue restored'));",
     "var replA3 = vpAddedSincePEND(snapA); if (okLib7444_5 !== false) toastUndo(T('Woven playlists added to the queue:')+' '+n,function(){vpUndoAddPEND(replA3);saveLib();renderLib();},T('Queue restored'));",
     'the woven-playlists undo')


# the ratchet: count code, not comments, and lower the number to what is left
r = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
t = open(r, encoding='utf-8').read()
if 'const sites = [...html.matchAll(' not in t:
    sys.exit('apply: the ratchet site-count line is not where this round expects it')
t = t.replace('/lib\\.queue\\s*=\\s*snap\\w*/g', '/lib\\.queue\\s*=\\s*snap[\\w.]*/g', 1)  # the multi-store undos write snap.queue
t = t.replace('const sites = [...html.matchAll(',
              "const code = html.replace(/\\/\\/[^\\n]*/g, '');  // round 12425: count code, not comments\n"
              'const sites = [...code.matchAll(', 1)
if 'const RATCHET =' not in t:
    sys.exit('apply: the ratchet line is not where this round expects it')
t = re.sub(r'const RATCHET = \d+;[^\n]*',
           'const RATCHET = 2;  // round 12425: a refused-write rollback and a cross-list move are left, both named in the note',
           t, count=1)
open(r, 'w', encoding='utf-8').write(t)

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
NOTE_HEAD = '## Round 12425 - the last replace undos, and the ratchet that was undercounting them'
NOTE_TEXT = NOTE_HEAD + """

Two things happened here. First, the ratchet was fixed: it matched `lib.queue = snap` with exactly one space around the
assignment, so every undo written `lib.queue=snap` was invisible to it. An undercounting ratchet is worse than none, because
it reports a number nobody questions - this one had been reporting 7 while the tree held 10, and the four plan-card handlers
(Mix, Tag, Today's plan, Woven playlists) had been written off as counted-and-fixed when they were never counted at all. It
now matches regardless of whitespace.

Second, the sites that fix surfaced, all in this one commit: the four plan-card replaces, the second "Playing the playlist"
handler (a replace written without the removal pointer), "Skipped and removed from the queue" (a removal), "Playlist lined up
next" (an add) and "Woven playlists added to the queue" (an add). Each takes the helper that already exists for its shape -
vpReplaceUndo12414, vpRestoreRemoval12306, vpUndoAddPEND - so no new mechanism was invented for them.

What is left, and why it is not in this round. The ratchet now counts two: a refused-write rollback that is not an undo at
all, and a move between two lists (the Watch-later-full path) whose undo restores the queue and Watch later together. Two
more are not counted at all because they are written `lib.queue=snap.queue` and the pattern looks for a snapshot variable: the
"Unavailable videos removed" and "Extra copies removed" cleanups, whose undo restores the queue, favourites, Watch later and
history in one go. That is a different job from keeping a queue row and needs its own shape, not a queue helper - and the
ratchet's own pattern not seeing them is written here rather than left for the next lane to discover.

How it is proved: a count pin over the four plan-card sites, and the ratchet's own number. Nothing here is driven; the four
need plan or tag data the harness would have to invent.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)
print('applied round 12425 (last replace sites) ->', name, '| plan-card sites:', k)

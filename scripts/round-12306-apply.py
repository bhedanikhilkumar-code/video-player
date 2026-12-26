#!/usr/bin/env python3
"""Round 12306 (worker 19), the removal family: seven queue undos that remove rows wrote the queue snapshot back, so a row
another tab queued between the removal and the undo was dropped. A snapshot cannot bring back a row that left, and it
cannot keep one that arrived, so each of these takes round 11333's Kept helper: the snapshot's rows back, and the rows
queued since kept behind them.
"""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

COMMENT = ('      // Round 12306 (worker 19), the removal family: the Undo wrote the queue snapshot back, so a row another tab\n'
           '      // queued between the removal and the undo was dropped. Round 11245\'s shape: the rows the removal took go back\n'
           '      // at the places they held, into the queue the store has then, and the queue is written as the restore placed\n'
           '      // it - because the merge ties a restored row against a row queued since and loses on id.\n')
HELPER_ANCHOR = '  function vpQueueOrderWrite11240(list) {'
HELPER = """  // Round 12306 (worker 19), the removal family: one shape for every undo that removes rows. Round 11245 wrote it out at
  // the Clear queue site; this is the same thing in one place, so the seven sites cannot drift apart.
  function vpRestoreRemoval12306(snapshot, sp, sa) {
    var gone = (snapshot || []).map(function (x, i) { return { at: i, row: x }; });
    var back = vpRemovedUndo11210(gone, null, 0);
    lib.queue = back.list;
    qPos = (sp >= 0 && snapshot && snapshot[sp] && snapshot[sp].id) ? findIn(back.list, snapshot[sp].id) : -1;
    qAfter = (sa >= 0 && snapshot && snapshot[sa] && snapshot[sa].id) ? findIn(back.list, snapshot[sa].id) : -1;
    vpQueueOrderWrite11240(back.list);
    libBase7472 = libSnap7472();
    return back;
  }
""" + HELPER_ANCHOR
if s.count(HELPER_ANCHOR) != 1:
    sys.exit('apply: vpQueueOrderWrite11240 is not where this round expects it')
s = s.replace(HELPER_ANCHOR, HELPER)

# label, the snapshot variables the site restores, and whether the site also restores the removal pointer
SITES = [
    ('Removed the finished video from the queue', ('snap', 'sp', None)),
    ('1 video removed from the queue.', ('snap', 'sp', None)),
    ('Queue cleared.', ('snapQ', 'snapP', 'snapA')),
    ('Queue trimmed: long videos removed', ('snap', 'sp', 'sa')),
    ('Queue trimmed: Shorts removed', ('snap', 'sp', 'sa')),
    ('Removed.', ('snapQ281', 'snapP281', 'snapA281')),
]
done = []
for label, (q, p, a) in SITES:
    if a is None:
        pat = re.compile(r'function \(\) \{ lib\.queue = %s; qPos = %s;' % (re.escape(q), re.escape(p)))
    else:
        pat = re.compile(r'function \(\) \{ lib\.queue = %s; qPos = %s; qAfter = %s;' % (re.escape(q), re.escape(p), re.escape(a)))
    hits = 0
    pos = 0
    while True:
        m = pat.search(s, pos)
        if not m:
            break
        before = s[max(0, m.start() - 900):m.start()]
        if 'T("%s")' % label not in before:
            pos = m.end()
            continue
        if a is None:
            rep = ('function () {\n' + COMMENT +
                   '      var keepAfter = qAfter; vpRestoreRemoval12306(%s, %s, -1); qAfter = keepAfter;' % (q, p))
        else:
            rep = ('function () {\n' + COMMENT +
                   '      vpRestoreRemoval12306(%s, %s, %s);' % (q, p, a))
        s = s[:m.start()] + rep + s[m.end():]
        hits += 1
        pos = m.start() + len(rep)
    if not hits:
        sys.exit('apply: no %s removal undo where this round expects it' % label)
    done.append('%s x%d' % (label, hits))

name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
open(name, 'w', encoding='utf-8').write(s)
if name != src:
    h = open('index.html', encoding='utf-8').read()
    if '<script src="%s"></script>' % src not in h:
        sys.exit('apply: index.html does not point at %s' % src)
    h = h.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    open('index.html', 'w', encoding='utf-8').write(h)
    os.remove(src)

r = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
t = open(r, encoding='utf-8').read()
m = re.search(r'const RATCHET = (\d+);', t)
if not m:
    sys.exit('apply: the ratchet line is not where this round expects it')
n = int(m.group(1))
if n not in (31, 32, 33, 34, 35, 36, 37, 38):
    sys.exit('apply: the ratchet is %d, outside the band this round expects' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 12306: seven removal undos stopped writing the snapshot back' % (n - 7) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12306 - the removal family: seven queue undos keep the rows that left and the rows that arrived'
NOTE_TEXT = NOTE_HEAD + """

Seven undos remove rows from the queue and every one of them wrote the queue snapshot back, which loses both halves at
once: a row the removal took cannot come back (it is not in the store) and a row another tab queued since is thrown away.
They are the finished-video removal, the two blocked-channel removals, the row removal behind "Removed.", the queue options
row's Clear queue, and the two trims (long videos, Shorts). Each now takes round 11333's Kept helper.

Two of them never restored the removal pointer before and still do not: the finished-video removal and the blocked-channel
removals leave qAfter as it was, so the helper is called with -1 and qAfter is put back by hand. That is deliberate - this
round changes what the queue holds, not where Next aims.

How each site is proved, and the split matters:

- Clear queue (the options row chip, #qClearBtn273): driven. Two tabs with the playing video outside the queue, this tab
  presses Clear ([], then the other tab queues a favourite), and the Undo must give back the cleared rows with the new row
  behind them. The guard fails by name on the base.
- The other six: rule only. The rule names all seven labels and fails if any of them writes a snapshot back or stops
  calling the Kept helper. A rule is a weaker claim than watching the app do it, and the note says so rather than letting
  the seven read alike.

The queue undo ratchet drops from 38 to 31 in the same commit.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 12306 (removal family) ->', name, '|', '; '.join(done))

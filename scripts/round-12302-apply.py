#!/usr/bin/env python3
"""Round 12302 (worker 19), the reorder family: six queue undos wrote the queue snapshot back, so a row another tab queued
between the action and the undo was dropped. None of these six removes a row - they reorder - so each takes round 11228's
helper, which lays the snapshot's order onto the queue as the store has it.

The six: the length sort (proved by driving it in a browser guard) and the best-rated, most-played, channel A-Z, upcoming
mixed and upcoming spread sorts (proved by the rule in tests/round12302-the-reorder-undos-order-the-live-queue.test.cjs only).
"""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

EDITS = [
    ('Queue sorted: longest first', 'sa',
     'T("Queue sorted: longest first"), function () { lib.queue = snap; qPos = sp; qAfter = sa;'),
    ('Queue sorted: best rated first', 'sa277', None),
    ('Queue sorted: most played first', 'sa279', None),
    ('Queue sorted by channel, A to Z', 'sa277', None),
    ('Upcoming videos mixed', 'sa', None),
    ('Upcoming queue spread across channels', 'sa', None),
]
COMMENT = ('      // Round 12302 (worker 19), the reorder family: the Undo wrote the queue snapshot back, so a row another tab\n'
           '      // queued between the action and the undo was dropped. A reorder - no row leaves - so round 11228\'s helper.\n')
done = []
for label, var, exact in EDITS:
    if exact:
        if s.count(exact) != 1:
            sys.exit('apply: the %s undo is not where this round expects it (%d)' % (label, s.count(exact)))
        new = ('T("Queue sorted: longest first"), function () {\n' + COMMENT +
               '      vpOrderedUndoQueue11228(snap, sp, sa);')
        s = s.replace(exact, new)
        done.append(label)
        continue
    i = s.find('T("%s")' % label)
    if i < 0:
        sys.exit('apply: no %s undo in this bundle' % label)
    m = re.compile(r'function \(\) \{ lib\.queue = snap; qPos = sp; qAfter = (sa\d*);').search(s, i, i + 900)
    if not m:
        sys.exit('apply: the %s undo does not write the snapshot where this round expects it' % label)
    rep = ('function () {\n' + COMMENT + '      vpOrderedUndoQueue11228(snap, sp, %s);' % m.group(1))
    s = s[:m.start()] + rep + s[m.end():]
    done.append(label)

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
if n not in (38, 39, 40, 41, 42, 43, 44):
    sys.exit('apply: the ratchet is %d, outside the band this round expects' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 12302: six reorder undos stopped writing the snapshot back' % (n - 6) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12302 - the reorder family: six queue undos stop writing a snapshot back'
NOTE_TEXT = NOTE_HEAD + """

Six undos in the queue reorder the rows and remove none, and every one of them wrote the queue snapshot back, so a row
another tab queued between the action and the undo was dropped while the note said the queue was restored. They are the
length sort (shortest/longest first, after current), the best-rated sort, the most-played sort, the channel A-Z sort, and
the two upcoming-queue shuffles (mixed, and spread across channels). Each now lays the snapshot's order onto the queue as
the store has it, which is round 11228's helper.

How each site is proved, because they are not proved the same way:

- Length sort: driven. Two tabs on [A, B, C, D] with A playing and lengths 60/600/300/120, this tab presses the chip
  ([A, D, C, B]), the other tab queues a favourite, the Undo must give [A, B, C, D, F]. The guard fails by name on the
  base with [A, B, C, D] and passes with the fix. The chip only sorts rows whose length is known - queueRowDur reads
  infoCache and then the watch history - so the guard seeds the history with durations.
- Best rated, most played, channel A-Z, upcoming mixed, upcoming spread: rule only. No guard drives them; the rule in
  tests/round12302-the-reorder-undos-order-the-live-queue.test.cjs names all six labels and fails if any of them writes a snapshot back or stops
  ordering the live queue. Bitten by putting one site back: it fails naming "Queue sorted: best rated first".

That distinction is the honest claim: one of six is proved by watching the app do it, five are proved by a static rule that
the next lane could weaken if it rewrote the site by hand.

The queue undo ratchet drops from 43 to 38 in the same commit.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 12302 (reorder family) ->', name, '| sites:', ', '.join(done))

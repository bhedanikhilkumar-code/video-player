#!/usr/bin/env python3
"""Round 12309 (worker 19), the adds family: ten undos that take back a queue add wrote the queue snapshot back, which
throws away a row another tab queued since. Each action now records the rows it added while it runs, and the undo filters
on that set, keeping everything else. The two clear controls also get a pin here, so a later round cannot "fix" one into the
other."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

HELPER_ANCHOR = '  function vpQueueOrderWrite11240(list) {'
HELPERS = '''  // Round 12309 (worker 19), the adds family: an Undo on "added to the queue" has to take back exactly the rows that
  // action added and keep everything else, including a row another tab queued since. A snapshot cannot tell those apart, so
  // the action records what it added while it runs and the undo filters on that.
  function vpAddedSincePEND(snapshot) {
    var was = {}, out = {};
    (snapshot || []).forEach(function (x) { if (x && x.id) was[x.id] = 1; });
    lib.queue.forEach(function (x) { if (x && x.id && !was[x.id]) out[x.id] = 1; });
    return out;
  }
  function vpUndoAddPEND(added) {
    var before = lib.queue.length;
    lib.queue = lib.queue.filter(function (x) { return !x || !x.id || !added[x.id]; });
    if (qPos >= lib.queue.length) qPos = lib.queue.length ? lib.queue.length - 1 : -1;
    vpQueueOrderWrite11240(lib.queue);
    libBase7472 = libSnap7472();
    return before !== lib.queue.length;
  }
''' + HELPER_ANCHOR
if s.count(HELPER_ANCHOR) != 1:
    sys.exit('apply: vpQueueOrderWrite11240 is not where this round expects it')
s = s.replace(HELPER_ANCHOR, HELPERS)

pat = re.compile(r'function \(\) \{ lib\.queue = (snap\w*);')
k, pos = 0, 0
while True:
    m = pat.search(s, pos)
    if not m:
        break
    back = s[max(0, m.start() - 800):m.start()]
    if not re.search(r'T\("(?:Added|1 video added|\{n\} favourites added)', back):
        pos = m.end()
        continue
    snap = m.group(1)
    t = s.rfind('toastUndo(', 0, m.start())
    if t < 0:
        pos = m.end()
        continue
    line_start = s.rfind('\n', 0, t) + 1
    k += 1
    s = s[:line_start] + 'var addedPEND%d = vpAddedSincePEND(%s);\n        ' % (k, snap) + s[line_start:]
    m2 = pat.search(s, line_start)
    if not m2 or m2.group(1) != snap:
        sys.exit('apply: lost the %s add undo while patching site %d' % (snap, k))
    s = s[:m2.start()] + 'function () { vpUndoAddPEND(addedPEND%d);' % k + s[m2.end():]
    pos = m2.start() + 20
if k != 10:
    sys.exit('apply: patched %d add sites, this round fixes ten' % k)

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
if n not in (21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31):
    sys.exit('apply: the ratchet is %d, outside the band this round expects' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 12309: ten add undos stopped writing the snapshot back' % (n - 10) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)

NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12309 - the adds family: ten add undos take back exactly what they added, and the two clear controls are pinned'
NOTE_TEXT = NOTE_HEAD + """

Ten undos that take back a queue add wrote the queue snapshot back, so a row another tab queued since was thrown away with
the rows this action added - the snapshot cannot tell the two apart. Each action now records the rows it added while it runs
(vpAddedSincePEND, the synchronous difference against its own snapshot) and the undo filters on that set
(vpUndoAddPEND), writing the queue order as it placed it, which is round 11240's rule about a restored row losing to a newer
one on id.

The same commit carries a pin on the two clear controls, because the round that "fixes" one into the other is the obvious
next mistake: the queue options row's Clear keeps the row that is playing when it can (`lib.queue = keep ? [keep] : []`) and
the library's Clear empties everything. Recorded with it, as a reading and not a rule: after the library clear with a video
playing, the queue panel says "Queue is empty. Add links with Add to queue." - true, because the waiting queue is empty and
the video plays from outside it. Bitten by emptying the options row the blunt way; the pin fails naming the sentence about
keeping the playing row.

How this round is proved, and it is weaker than the two before it: no guard drives an add path. Rounds 12302 and 12306 each
drove one site in a browser; here the ten are covered by a count pin (ten captures, ten filtering undos, the helpers present)
and by the ratchet dropping 31 to 21. The pin about the clear controls is a rule too. Nothing here is proved by watching the
app do it, and the note says so rather than letting the ten read like the driven ones.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 12309 (adds family) ->', name, '| sites:', k)

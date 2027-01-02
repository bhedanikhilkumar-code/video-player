#!/usr/bin/env python3
"""Round 11333 (worker 19): the "Kept only the picked videos" Undo wrote the queue snapshot back, so a row another tab
queued between the clean and the undo was dropped. Re-apply the fix onto the base the lock holds."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

OLD = ('T("Kept only the picked videos"), function () { lib.queue = snapQ; qPos = snapP; qAfter = sa; qPicked = snapSel;')
NEW = '''T("Kept only the picked videos"), function () {
      // Round 11333 (worker 19): the Undo wrote the queue snapshot back, so a row another tab queued between the clean
      // and the undo was dropped. This site is a removal, so it needs the snapshot's rows back AND the row queued
      // since; vpOrderedUndoQueueKept11333 does both.
      vpOrderedUndoQueueKept11333(snapQ, snapP, sa); qPicked = snapSel;'''
if s.count(OLD) != 1:
    sys.exit('apply: the keep-only undo is not where round 11333 expects it (%d)' % s.count(OLD))
s = s.replace(OLD, NEW)

ANCHOR = '  function vpOrderedUndoQueue11228(snapshot, sp, sa) {'
HELPER = '''  // Round 11333 (worker 19): a removal undo has to bring back the rows the clean took AND keep a row another tab
  // queued since. vpOrderedUndoQueue11228 can only reorder the queue as it is now, so a row that left never returns;
  // this restores the snapshot and re-inserts each row queued since right after the nearest live row above it.
  function vpOrderedUndoQueueKept11333(snapshot, sp, sa) {
    var live = vpLibList9912("queue");
    if (!live) live = lib.queue.slice();
    var inSnap = {}, have = {}, out = [];
    (snapshot || []).forEach(function (x) { if (x && x.id) inSnap[x.id] = 1; });
    (snapshot || []).forEach(function (x) {
      if (!x || !x.id || have[x.id]) return;
      var hit = null;
      live.forEach(function (y) { if (!hit && y && y.id === x.id) hit = y; });
      out.push(hit || x); have[x.id] = 1;
    });
    var inLive = {};
    live.forEach(function (x) { if (x && x.id) inLive[x.id] = 1; });
    live.forEach(function (x, i) {
      if (!x || !x.id || inSnap[x.id] || have[x.id]) return;
      var at = 0;
      for (var j = i - 1; j >= 0; j--) {
        var p = -1;
        if (live[j] && live[j].id) for (var k = 0; k < out.length; k++) if (out[k].id === live[j].id) { p = k; break; }
        if (p >= 0) { at = p + 1; break; }
      }
      // skip the rows the clean took that sat after that anchor: in the queue as it was when this row was queued,
      // they were not there, so the row queued since stays behind them (round 11245's order).
      while (at < out.length && !inLive[out[at].id]) at++;
      out.splice(at, 0, x); have[x.id] = 1;
    });
    lib.queue = out;
    qPos = (sp >= 0 && snapshot && snapshot[sp] && snapshot[sp].id) ? findIn(out, snapshot[sp].id) : sp;
    qAfter = (sa >= 0 && snapshot && snapshot[sa] && snapshot[sa].id) ? findIn(out, snapshot[sa].id) : sa;
  }
''' + ANCHOR
if s.count(ANCHOR) != 1:
    sys.exit('apply: vpOrderedUndoQueue11228 is not where round 11333 expects it (%d)' % s.count(ANCHOR))
s = s.replace(ANCHOR, HELPER)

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
    sys.exit('apply: the ratchet line is not where round 11333 expects it')
n = int(m.group(1))
if n not in (47, 48):
    sys.exit('apply: the ratchet is %d, neither 47 nor 48' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 11333: Keep only picked stopped writing the snapshot back' % (n - 1) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)
# The lane note. The prep resets the tree, so the note has to be written here or it is lost with the reset.
NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 11333 - the Keep only picked undo dropped the row another tab had queued'
NOTE_TEXT = NOTE_HEAD + """

"Keep only picked" leaves the picked rows and the playing one and throws the rest away, and its Undo wrote the queue
snapshot back, so a row another tab queued between the clean and the undo was dropped while the note said "Queue
restored". Measured with two tabs on [A, B, C] with A playing: this tab picks B and presses Keep only picked ([A, B]),
the other tab queues a favourite, and the Undo leaves three rows where four were watched.

### The rule for the rest of the snapshot undos: 11228's helper is for reorders, not removals

`vpOrderedUndoQueue11228(snapshot, sp, sa)` keeps the queue as the store has it and lays the snapshot's order onto it.
That is right for a reorder - Mix, Reverse, Sort A-Z, Move to top, Move to end - because every row in the snapshot is
still in the queue. **At a removal site it is wrong, and it is wrong quietly.** A row the clean removed is not in the
store, so the helper cannot put it back: pointed at this site it produced [A, B, D] with C, the row the clean removed,
gone. Swapping 11228's helper into a removal undo trades one dropped row for another and still prints "Queue restored".

A removal undo needs both halves: the snapshot's rows back, and the row another tab queued since. Round 11333 adds
`vpOrderedUndoQueueKept11333(snapshot, sp, sa)`: it restores the snapshot in its own order, then re-inserts each row
queued since right after the nearest live row above it, skipping the rows the clean took that sat after that anchor -
so the row queued since lands behind them, which is round 11245's order ([A, B, F] from a cleared [A, B]). After:
[A, B, C, D]. Use the Kept helper at every undo that removes rows; 11228's helper stays for the reorders.

The queue undo ratchet drops from 48 to 47 in the same commit. Bitten on the base: the guard fails by name with
[A, B, C] on main.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 11333 ->', name)

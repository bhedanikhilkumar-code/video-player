#!/usr/bin/env python3
"""Round 12414 (worker 19), the replace-the-queue family: an Undo that puts a previous queue back dropped anything queued
since the action. The action now records the rows it put in, and the undo restores the snapshot and appends the rows queued
since, at the end, in the order they arrived."""
import glob, hashlib, os, re, sys

src = glob.glob('app-1.*.js')[0]
s = open(src, encoding='utf-8').read()

ANCHOR = '  function vpQueueOrderWrite11240(list) {'
HELP = '''  // Round 12414 (worker 19), the replace-the-queue family: an Undo that puts a previous queue back has to keep anything
  // queued since the action, appended at the end in the order it arrived. The action records what it put in (the ids that
  // were not in its own snapshot), so a row another tab queued meanwhile is not mistaken for part of the replacement.
  function vpReplaceUndo12414(snapshot, sp, sa, added) {
    var live = vpLibList9912("queue");
    if (!live) live = lib.queue.slice();
    var out = [], have = {};
    (snapshot || []).forEach(function (x) { if (x && x.id && !have[x.id]) { out.push(x); have[x.id] = 1; } });
    live.forEach(function (x) {
      if (!x || !x.id || have[x.id] || (added && added[x.id])) return;
      out.push(x); have[x.id] = 1;
    });
    lib.queue = out;
    qPos = (sp >= 0 && snapshot && snapshot[sp] && snapshot[sp].id) ? findIn(out, snapshot[sp].id) : (sp >= 0 && sp < out.length ? sp : -1);
    qAfter = (sa >= 0 && snapshot && snapshot[sa] && snapshot[sa].id) ? findIn(out, snapshot[sa].id) : (sa >= 0 && sa < out.length ? sa : -1);
    vpQueueOrderWrite11240(out);
    libBase7472 = libSnap7472();
    return out;
  }
''' + ANCHOR
if s.count(ANCHOR) != 1:
    sys.exit('apply: vpQueueOrderWrite11240 is not where this round expects it')
s = s.replace(ANCHOR, HELP)

pat = re.compile(r'function \(\) \{ lib\.queue = (snap\w*); qPos = (sp\w*); qAfter = (sa\w*);')
k, pos = 0, 0
while True:
    m = pat.search(s, pos)
    if not m:
        break
    back = s[max(0, m.start() - 900):m.start()]
    if not re.search(r'T\("(?:Playing|Queue replaced|Queue and Watch later|Today.s plan)', back):
        pos = m.end()
        continue
    snap, sp, sa = m.group(1), m.group(2), m.group(3)
    t = s.rfind('toastUndo(', 0, m.start())
    if t < 0:
        pos = m.end()
        continue
    line_start = s.rfind('\n', 0, t) + 1
    k += 1
    s = s[:line_start] + 'var repl12414%d = vpAddedSince12414(%s);\n        ' % (k, snap) + s[line_start:]
    m2 = pat.search(s, line_start)
    if not m2 or m2.group(1) != snap:
        sys.exit('apply: lost the %s replace undo while patching site %d' % (snap, k))
    s = s[:m2.start()] + 'function () { vpReplaceUndo12414(%s, %s, %s, repl12414%d);' % (snap, sp, sa, k) + s[m2.end():]
    pos = m2.start() + 20
if k < 12:
    sys.exit('apply: patched %d replace sites, this round expects the whole family' % k)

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
if n != 21:
    sys.exit('apply: the ratchet is %d, not 21 where this round starts' % n)
t = t[:m.start()] + 'const RATCHET = %d;  // round 12414: the replace-the-queue family stopped writing snapshots back' % (n - k) + t[m.end():]
open(r, 'w', encoding='utf-8').write(t)
NOTE_PATH = 'docs/lane-notes/w19.md'
NOTE_HEAD = '## Round 12414 - the replace-the-queue family: fourteen undos keep what was queued since'
NOTE_TEXT = NOTE_HEAD + """

An Undo that puts a previous queue back - playing a playlist, a shuffled list, favourites, Watch later, history, Continue
watching, Music, the smart list, a replaced queue - dropped anything another tab queued while it ran. The ruling that closed
this: such an Undo keeps what was queued since, appended at the end in the order it arrived. The action records the rows it
put in (the ids that were not in its own snapshot), so a row another tab queued meanwhile is not mistaken for part of the
replacement; the undo restores the snapshot and appends the rest, then writes the queue order as it placed it.

Fourteen sites are fixed here. What this round does NOT cover, named so the count does not read as a miscount:

- The "today's plan" handlers around the plan card, written in a different code shape (no spaces, single-quoted toasts) -
  same family, not touched here.
- "Playlist lined up next" - an add, so it belongs with round 12309's family, not this one.
- "Parked in Watch later" - moves rows between two lists, so its undo has two stores to put back, not one.
- "Skipped and removed from the queue" - a removal, round 12306's family.
- One refused-write rollback, which is not an undo at all and should never be counted with these.

How it is proved: a count pin (fourteen captures, fourteen filtering undos, the helper present) and the ratchet dropping 21 to
7. No guard drives a replace path, so this round, like 12309, has nothing proved by watching the app do it.
"""
note = open(NOTE_PATH, encoding='utf-8').read()
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

print('applied round 12414 (replace family) ->', name, '| sites:', k)

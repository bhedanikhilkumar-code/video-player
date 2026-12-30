#!/usr/bin/env python3
"""Round 11228 (worker 19): the queue's reorder undos keep a row another tab queued.

Mix order, Reverse order and Sort A to Z each wrote the queue snapshot back on Undo. The undo now puts the snapshot's
order onto the queue as the store has it, so a row queued since stays (round 9911's answer on the queue). Sort by length
shares the same undo body and is deliberately left alone: it cannot be driven without learned lengths, and a changed site
with no guard measuring it is not landed here. It stays in round 11217's ratchet count.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent. Run by scripts/round-11228-prep.sh.
"""
import hashlib, glob, os, sys

OLD = 'lib.queue = snap; qPos = sp; qAfter = sa; saveLib(); renderLib();'
NEW = 'vpOrderedUndoQueue11228(snap, sp, sa); saveLib(); renderLib();'
CHIPS = ['T("Queue order mixed")', 'T("Queue order reversed")', 'T("Queue sorted: A to Z")']
ANCHOR = '  function vpRowUndo9912(snapshot, listName, item, fallback) {'
HELPER = '''  // Round 11228 (worker 19): the queue's reorder undos (Mix order, Reverse order, Sort A to Z) wrote the queue snapshot
  // back, so a row another tab queued between the reorder and the undo was dropped while the note said "Queue restored".
  // This is round 9911's answer on the queue: the snapshot's order first, then whatever arrived since in the store's
  // order, and a row another tab removed stays removed because it is no longer there. The two pointers follow their rows
  // by id, so an undo that moved the playing row still lands on it. Sort by length shares this undo body and is left as
  // it was on purpose: it cannot be driven without learned lengths, so it has no guard of its own yet.
  function vpOrderedUndoQueue11228(snapshot, sp, sa) {
    var cur = vpLibList9912("queue");
    if (!cur) cur = lib.queue.slice();
    var byId = {}, order = [];
    cur.forEach(function (x) { if (x && x.id && !byId[x.id]) { byId[x.id] = x; order.push(x.id); } });
    var out = [];
    (snapshot || []).forEach(function (x) { if (x && x.id && byId[x.id]) { out.push(byId[x.id]); delete byId[x.id]; } });
    order.forEach(function (id) { if (byId[id]) { out.push(byId[id]); delete byId[id]; } });
    lib.queue = out;
    qPos = (sp >= 0 && snapshot && snapshot[sp] && snapshot[sp].id) ? findIn(out, snapshot[sp].id) : sp;
    qAfter = (sa >= 0 && snapshot && snapshot[sa] && snapshot[sa].id) ? findIn(out, snapshot[sa].id) : sa;
  }
''' + ANCHOR

NOTE = """

## Round 11228 - the queue's reorder undos dropped a row another tab had queued

Mix order, Reverse order and Sort A to Z each snapshot the queue and wrote it back on Undo (`lib.queue = snap; qPos = sp;
qAfter = sa`), so a row another tab queued between the reorder and the undo was dropped while the note said "Queue
restored". Measured with two tabs on a six-row queue: this tab reorders, the other tab queues a favourite, this tab's
Undo leaves six rows where seven were watched. This is round 9911's shape at three more sites.

The fix is 9911's answer on the queue: the snapshot's order first, then whatever arrived since in the store's order, and a
row another tab removed stays removed because it is no longer there. Both pointers follow their rows by id, so an undo
that moved the playing row still lands on it. After: the six rows in their old order with the new row after them.

Two things worth keeping. The seed is six rows, not two, and that is not decoration: with two rows a random Mix order has
a fifty-fifty chance of producing the order it started in, and the guard then fails on "changed the order" for a chip that
is working - a false red that reads exactly like a broken chip. And Sort by length shares this same undo body and is
deliberately not changed here: it cannot be driven without learned lengths, so it has no guard of its own, and it stays
counted in round 11217's ratchet until a round can measure it.

Red first: on main the guard fails at `#reverseQueueBtn undo puts the old order back and keeps the row queued since`;
reverting only the mix site fails it by name at `#mixQueueBtn`.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11228: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if 'vpOrderedUndoQueue11228' not in s:
        lines = s.split('\n')
        hits = 0
        for i, line in enumerate(lines):
            if any(c in line for c in CHIPS) and OLD in line:
                lines[i] = line.replace(OLD, NEW, 1)
                hits += 1
        if hits != len(CHIPS):
            print('apply-11228: found %d of %d reorder chips in %s' % (hits, len(CHIPS), src), file=sys.stderr)
            return 3
        s = '\n'.join(lines)
        if s.count(ANCHOR) != 1:
            print('apply-11228: the 9912 helper anchor is not unique in %s' % src, file=sys.stderr)
            return 4
        s = s.replace(ANCHOR, HELPER)
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11228' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11228: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11228-the-reorder-undos-keep-a-row-another-tab-queued.browser.cjs scripts/round-11228-apply.py scripts/round-11228-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

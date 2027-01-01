#!/usr/bin/env python3
"""Round 11240 (worker 19): "Keep next 10" undo keeps a row another tab queued, and the ratchet drops to 53.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent. Run by scripts/round-11240-prep.sh.
"""
import hashlib, glob, os, sys

A1 = '      var cut = lib.queue.slice(start + KEEP), qAfterNew = qAfter, keptPin = [];'
A1N = A1 + '''
      // Round 11240 (worker 19): the Undo wrote the whole queue snapshot back, so a row another tab queued between the
      // trim and the undo was dropped while the note said "Queue restored". The rows this chip takes are recorded with
      // the places they held (9912's shape for a removal) and the undo puts exactly those back into the queue the store
      // has then - a row queued since stays.
      var playing11240 = lib.queue[qPos >= 0 ? qPos : -1], gone11240 = [];
      cut.forEach(function (x, ci) { if (x && !x.pin) gone11240.push({ at: start + KEEP + ci, row: x }); });'''

A2 = '      if (okLib7438_12 !== false) toastUndo(T("Queue trimmed: kept the next 10, removed") + " " + (extra - keptPin.length), function () { lib.queue = snap; qPos = sp; qAfter = sa; saveLib(); renderLib(); }, T("Queue restored"));'
A2N = '''      if (okLib7438_12 !== false) toastUndo(T("Queue trimmed: kept the next 10, removed") + " " + (extra - keptPin.length), function () {
        var back11240 = vpRemovedUndo11210(gone11240, playing11240, 0);
        lib.queue = back11240.list;
        if (back11240.pos >= 0) { qPos = back11240.pos; qAfter = -1; }
        else {
          qPos = -1;
          var rowSa11240 = (sa >= 0 && sa < snap.length) ? snap[sa] : null;
          qAfter = (rowSa11240 && rowSa11240.id) ? findIn(back11240.list, rowSa11240.id) : -1;
        }
        vpQueueOrderWrite11240(back11240.list);
        libBase7472 = libSnap7472();
        saveLib(); renderLib();
        // Round 9913's rule at this site: an undo with no room says so with the queue's own cap row and withholds the note.
        if (back11240.refused) { if (window.__vpUndoWriteRefused8851) window.__vpUndoWriteRefused8851(true); try { window.toastFail9064(T("The queue is full (50 videos).")); } catch (e11240) {} }
      }, T("Queue restored"));'''

ANCHOR = '  function vpRemovedUndo11210(removed, playingRow, afterPlace) {'
HELPER = '''  // Round 11240 (worker 19): a restored row belongs at the place it held, and the library merge cannot express that - it
  // gives every row the lower of its current and stored position, so a row queued after the trim (stored position 11)
  // beats a row restored to position 11 (current only). Measured on "Keep next 10": the restore built [..., v11, v12, D]
  // and the merge wrote [..., D, v11, v12]. So the queue is written as the restore placed it, with the store's other keys
  // kept and the merge base re-snapshotted - round 11212's decision at this site, 9982's precedent behind it.
  function vpQueueOrderWrite11240(list) {
    try {
      var raw11240 = localStorage.getItem("vp-library.v1");
      var st11240 = raw11240 ? JSON.parse(raw11240) : null;
      if (st11240 && typeof st11240 === "object" && !Array.isArray(st11240)) {
        st11240.queue = list.slice(0, 50);
        localStorage.setItem("vp-library.v1", JSON.stringify(st11240));
      }
    } catch (eW11240) { try { if (typeof storageWarn === "function") storageWarn(); } catch (e2) {} }
  }
''' + ANCHOR

NOTE = """

## Round 11240 - the Keep next 10 undo dropped a row another tab had queued, and the ratchet drops to 53

"Keep next 10" trims every queue row past the kept ten, and its Undo wrote the whole queue snapshot back, so a row
another tab queued between the trim and the undo was dropped while the note said "Queue restored". Measured with two
tabs on a thirteen-row queue: this tab keeps the next ten (eleven rows), the other tab queues a favourite (twelve), then
this tab's Undo left thirteen rows where fourteen were watched.

The fix is 9912's shape: the rows the chip takes are recorded with the places they held and put back into the queue the
store has then, so a row queued since stays. With that in, all fourteen rows were back but in the order [..., D, v11,
v12]: the merge gives every row the lower of its current and stored position, and D (stored position 11, queued after the
trim) tied with the row restored to 11 and won on id. That is round 11212's finding at a second site, and the answer is
the same: the queue is written as the restore placed it, with the store's other keys kept and the merge base
re-snapshotted. After: [..., v11, v12, D].

The ratchet went from 54 to 50 in this round - three of those are round 11228's reorder chips, which landed after the
ratchet was written, and one is this chip. That is what the ratchet is for, and this round also makes it honest: it now asserts equality rather than
"no more than", so a decrease fails until the number is lowered in the same commit. Without that, a tree that put sites
back could read 53 against a stale 54 and pass while the real count was above where the tree ever was.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11240: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if 'vpQueueOrderWrite11240' not in s:
        if s.count(A1) != 1 or s.count(A2) != 1:
            print('apply-11240: the Keep next 10 handler is not the shape this round expects in %s' % src, file=sys.stderr)
            return 3
        s = s.replace(A1, A1N).replace(A2, A2N)
        if s.count(ANCHOR) != 1:
            print('apply-11240: the 11210 helper anchor is not unique in %s' % src, file=sys.stderr)
            return 4
        s = s.replace(ANCHOR, HELPER)
    ratchet = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
    rt = open(ratchet, encoding='utf-8').read()
    # Round 11240 (worker 19), on main's instruction: the ratchet asserted "no more than", so a tree that put sites back
    # could read 53 against a stale 54 and pass while the real count was above where the tree ever was. Equality is the
    # honest form: a decrease fails until the number is lowered in the same commit.
    old_assert = "assert.ok(sites.length <= RATCHET,"
    if old_assert in rt:
        rt = rt.replace(old_assert, "assert.equal(sites.length, RATCHET,")
        rt = rt.replace("'no new undo may restore the queue by assigning the snapshot: '", "'the queue undo ratchet must be lowered in the round that removes a site and raised never - this tree has '")
        rt = rt.replace(" + ' > ' + RATCHET + '", " + ' and the ratchet says ' + RATCHET + '")
    if 'const RATCHET = 54;' in rt:
        rt = rt.replace('const RATCHET = 54;', '// Round 11240 lowered this from 54 to 50: three reorder chips (round 11228) and "Keep next 10" stopped writing the\n// snapshot back. Lower it in the round that removes a site; never raise it.\nconst RATCHET = 50;')
        open(ratchet, 'w', encoding='utf-8').write(rt)
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\\n'
    if '## Round 11240' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11240: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11240-the-keep-next-ten-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11240-apply.py scripts/round-11240-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

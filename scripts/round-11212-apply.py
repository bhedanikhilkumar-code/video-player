#!/usr/bin/env python3
"""Round 11212 (worker 19): the Clear upcoming undo puts back the rows it took, in the order it took them.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent: a tree that already carries the fix is
relinked and left alone. Run by scripts/round-11212-prep.sh.
"""
import hashlib, glob, os, sys

OLD = '    var snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter;\n    // Round 297 new 3: pinned queue rows survive clean-up chips.\n    var tail = lib.queue.slice(base), kept = [];\n    tail.forEach(function (x, ti) { if (x.pin) { if (sa === base + ti) qAfterNew = base + kept.length; kept.push(x); } });\n    var dropped = tail.length - kept.length;\n    if (dropped <= 0) { toast(T("Only pinned videos upcoming - pinned rows stay.")); return; }\n    if (sa >= base && qAfterNew === sa) qAfterNew = -1;\n    lib.queue = lib.queue.slice(0, base).concat(kept);\n    qAfter = qAfterNew;\n    var okLib7435_5 = saveLib(); renderLib();\n    if (okLib7435_5 !== false) toastUndo(T("Upcoming queue cleared") + " (" + dropped + ")", function () { lib.queue = snap; qPos = sp; qAfter = sa; saveLib(); renderLib(); }, T("Queue restored"));'
NEW = '    var snap = lib.queue.slice(), sp = qPos, sa = qAfter, qAfterNew = qAfter;\n    // Round 297 new 3: pinned queue rows survive clean-up chips.\n    var tail = lib.queue.slice(base), kept = [];\n    tail.forEach(function (x, ti) { if (x.pin) { if (sa === base + ti) qAfterNew = base + kept.length; kept.push(x); } });\n    var dropped = tail.length - kept.length;\n    if (dropped <= 0) { toast(T("Only pinned videos upcoming - pinned rows stay.")); return; }\n    if (sa >= base && qAfterNew === sa) qAfterNew = -1;\n    // Round 11212 (worker 19): the Undo wrote the whole queue snapshot back (lib.queue = snap; qPos = sp; qAfter = sa),\n    // so a row another tab queued between the clear and the undo was dropped while the note said "Queue restored" - the\n    // other side of 11210\'s coin, and the same lost-update family. The chip records the rows it takes with the places\n    // they held, and the undo puts exactly those back into the queue the store has then, so a row queued since stays.\n    var playing11212 = lib.queue[qPos >= 0 ? qPos : -1];\n    var gone11212 = [];\n    tail.forEach(function (x, ti) { if (!x.pin) gone11212.push({ at: base + ti, row: x }); });\n    lib.queue = lib.queue.slice(0, base).concat(kept);\n    qAfter = qAfterNew;\n    var okLib7435_5 = saveLib(); renderLib();\n    if (okLib7435_5 !== false) toastUndo(T("Upcoming queue cleared") + " (" + dropped + ")", function () {\n      var back11212 = vpRemovedUndo11210(gone11212, playing11212, 0);\n      lib.queue = back11212.list;\n      // Round 11212 (worker 19): the rows go back where they held, and the store has to be written in that order rather\n      // than left to the library merge. Measured: the restore built [A, B, C, D] and the merge wrote [A, B, D, C], because\n      // the row another tab queued sits at stored position 1 and every other row takes the lower of its two positions -\n      // so a row that arrived after the clear landed ahead of a row that was there before it. A restore must not reorder\n      // rows the person did not touch, so the queue is written as the restore placed it, with the store\'s own other keys\n      // kept, and the merge base re-snapshotted to match. The merge still owns every other write; this is the one place\n      // whose intent it cannot express (round 9982 wrote the store directly for the same reason).\n      try {\n        var raw11212 = localStorage.getItem("vp-library.v1");\n        var st11212 = raw11212 ? JSON.parse(raw11212) : null;\n        if (st11212 && typeof st11212 === "object" && !Array.isArray(st11212)) {\n          st11212.queue = back11212.list.slice(0, 50);\n          localStorage.setItem("vp-library.v1", JSON.stringify(st11212));\n        }\n      } catch (eW11212) { try { if (typeof storageWarn === "function") storageWarn(); } catch (e2) {} }\n      if (back11212.pos >= 0) { qPos = back11212.pos; qAfter = -1; }\n      else {\n        // Round 3267\'s case: the playing row is not in the queue and qAfter remembers the first upcoming row. The row\n        // the snapshot had at that place is the one to point at again, wherever the restore put it.\n        qPos = -1;\n        var rowSa11212 = (sa >= 0 && sa < snap.length) ? snap[sa] : null;\n        qAfter = (rowSa11212 && rowSa11212.id) ? findIn(back11212.list, rowSa11212.id) : -1;\n      }\n      libBase7472 = libSnap7472();\n      saveLib(); renderLib();\n      if (back11212.refused) { if (window.__vpUndoWriteRefused8851) window.__vpUndoWriteRefused8851(true); try { window.toastFail9064(T("The queue is full (50 videos).")); } catch (e11212) {} }\n    }, T("Queue restored"));\n'
NOTE = '\n## Round 11212 - the Clear upcoming undo dropped a row another tab had queued\n\n"Clear upcoming" removes every queue row after the playing one, and its Undo wrote the whole queue snapshot back\n(`lib.queue = snap; qPos = sp; qAfter = sa`), so a row another tab queued between the clear and the undo was dropped\nwhile the note said "Queue restored" - the other side of 11210\'s coin, and the same lost-update family as 9910-9980.\n\nMeasured with two tabs, queue [A playing, B next, C after] with `qcur` on A: this tab clears (store [A]), the other tab\nqueues a favourite (store [A, D]), then this tab\'s Undo. Before: `["aaaaaaaaaa1","ffffffffff1"]` - B and C gone and D\nkept, which is the snapshot write doing exactly what it says. With the restore in, and before the ordering fix below, the\nqueue came back `[A, B, D, C]`.\n\nThat ordering is the part worth keeping. The restore builds `[A, B, C, D]` and the store ended `[A, B, D, C]`; the page\nand the store agreed, so it was the write and not the render. `libMergeList7472` gives every row the lower of its current\nand stored position, so D (stored position 1, the row queued after the clear) beat C (current position 2, a row that was\nin the queue before D existed). A restore must not reorder rows the person did not touch, and no expression of the merge\ncan say "before a row that arrived later". So the queue is written as the restore placed it: the store\'s other keys kept,\n`queue` replaced, and the merge base re-snapshotted to match. That is round 9982\'s precedent rather than a bypass - every\nother write still goes through the merge, and this is the one intent it cannot express.\n\nAfter: `["aaaaaaaaaa1","bbbbbbbbbbb","ccccccccccc","ffffffffff1"]`, and round 11210\'s Clear watched guard still passes on\nthe same tree, so the sibling undo is undisturbed. The cap case rides on 11210\'s helper, which refuses a row with no room\nand tells round 8851\'s gate not to print the done message.\n'

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11212: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if OLD in s:
        s = s.replace(OLD, NEW)
    elif 'back11212' not in s:
        print('apply-11212: neither the old handler nor the fix is in %s' % src, file=sys.stderr)
        return 3
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11212' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11212: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11212-the-clear-upcoming-undo-keeps-a-row-another-tab-queued.browser.cjs scripts/round-11212-apply.py scripts/round-11212-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

#!/usr/bin/env python3
"""Round 11245 (worker 19): the Clear queue undo keeps a row another tab queued, and the ratchet drops to 49.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent. Run by scripts/round-11245-prep.sh.
"""
import hashlib, glob, os, sys

OLD = '''function () { lib.queue = snap; qPos = sp; qAfter = sa; saveLib(); renderLib(); }, T("Queue restored")); });
  var dedupeQueueBtn = $("dedupeQueueBtn");'''
NEW = '''function () {
    // Round 11245 (worker 19): the Undo wrote the queue snapshot back, so a row another tab queued between the clear and
    // the undo was dropped while the note said "Queue restored". The rows the clear took go back at the places they held,
    // into the queue the store has then, and the queue is written as the restore placed it - 11212's and 11240's answer
    // at this site, because the merge ties a restored row against a row queued since and loses on id.
    var gone11245 = snap.map(function (x, i) { return { at: i, row: x }; });
    var back11245 = vpRemovedUndo11210(gone11245, null, 0);
    lib.queue = back11245.list;
    qPos = (sp >= 0 && snap[sp] && snap[sp].id) ? findIn(back11245.list, snap[sp].id) : -1;
    qAfter = (sa >= 0 && snap[sa] && snap[sa].id) ? findIn(back11245.list, snap[sa].id) : -1;
    vpQueueOrderWrite11240(back11245.list);
    libBase7472 = libSnap7472();
    saveLib(); renderLib();
    // Round 9913's rule at this site: an undo with no room says so with the queue's own cap row and withholds the note.
    if (back11245.refused) { if (window.__vpUndoWriteRefused8851) window.__vpUndoWriteRefused8851(true); try { window.toastFail9064(T("The queue is full (50 videos).")); } catch (e11245) {} }
  }, T("Queue restored")); });
  var dedupeQueueBtn = $("dedupeQueueBtn");'''

NOTE = """

## Round 11245 - the Clear queue undo dropped a row another tab had queued

"Clear" empties the queue (pinned rows too, and the note says so), and its Undo wrote the queue snapshot back, so a row
another tab queued between the clear and the undo was dropped while the note said "Queue restored". Measured with two
tabs: two rows in the queue, this tab clears it, the other tab queues a favourite, this tab's Undo leaves two rows where
three were watched.

The fix is 11212's and 11240's answer at a third site: the rows the clear took go back at the places they held, into the
queue the store has then, and the queue is written as the restore placed it - the merge ties a restored row against a row
queued since and loses on id, so leaving the order to it would put the newer row first. After: [A, B, D].

The ratchet drops from 50 to 49 here, in the same commit, which is now the only way it can move.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11245: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if 'gone11245' not in s:
        if s.count(OLD) != 1:
            print('apply-11245: the Clear handler is not the shape this round expects in %s' % src, file=sys.stderr)
            return 3
        s = s.replace(OLD, NEW)
    ratchet = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
    rt = open(ratchet, encoding='utf-8').read()
    if 'const RATCHET = 50;' in rt:
        rt = rt.replace('const RATCHET = 50;', 'const RATCHET = 49;  // round 11245: the Clear queue undo stopped writing the snapshot back')
        open(ratchet, 'w', encoding='utf-8').write(rt)
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\\n'
    if '## Round 11245' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11245: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11245-the-clear-queue-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11245-apply.py scripts/round-11245-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

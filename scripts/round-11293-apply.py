#!/usr/bin/env python3
"""Round 11293 (worker 19): the Pick many bar's Move to end undo keeps a row another tab queued.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent. Run by scripts/round-11293-prep.sh.
"""
import hashlib, glob, os, sys

MARK = 'T("Moved to the end of the queue."), function () { lib.queue = snapQ; qPos = snapP; qAfter = sa; qPicked = snapSel;'
NEW = '''T("Moved to the end of the queue."), function () {
      // Round 11293 (worker 19): the Undo wrote the queue snapshot back, so a row another tab queued between the move
      // and the undo was dropped. 9911's answer at this site: the snapshot's order put onto the queue as it is now, so a
      // row queued since stays.
      vpOrderedUndoQueue11228(snapQ, snapP, sa); qPicked = snapSel;'''

NOTE = """

## Round 11293 - the Pick many bar's Move to end undo dropped a row another tab had queued

"Move to end" sends the picked rows to the back of the queue, and its Undo wrote the queue snapshot back, so a row another
tab queued between the move and the undo was dropped while the note said "Queue restored". Measured with two tabs on
[A, B, C] with A playing: this tab picks B and moves it to the end ([A, C, B]), the other tab queues a favourite, and the
Undo leaves three rows where four were watched.

The fix is round 11228's helper at this site - the snapshot's order onto the queue as the store has it, so a row queued
since follows. After: [A, B, C, D]. The chip only became drivable in round 11250, which made the Pick many bar ask by id;
before that it did its work on no rows at all, which is why this site was never reached.

The queue undo ratchet drops from 49 to 48 in the same commit.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11293: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if 'Round 11293 (worker 19)' not in s:
        if s.count(MARK) != 1:
            print('apply-11293: the Move to end undo is not the shape this round expects in %s' % src, file=sys.stderr)
            return 3
        s = s.replace(MARK, NEW)
    ratchet = 'tests/round11239-the-queue-undo-ratchet.test.cjs'
    rt = open(ratchet, encoding='utf-8').read()
    if 'const RATCHET = 49;' in rt:
        rt = rt.replace('const RATCHET = 49;', 'const RATCHET = 48;  // round 11293: Move to end stopped writing the snapshot back')
        open(ratchet, 'w', encoding='utf-8').write(rt)
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11293' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11293: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11293-the-move-to-end-undo-keeps-a-row-another-tab-queued.browser.cjs tests/round11239-the-queue-undo-ratchet.test.cjs scripts/round-11293-apply.py scripts/round-11293-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

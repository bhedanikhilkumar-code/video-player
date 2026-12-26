#!/usr/bin/env python3
"""Round 11250 (worker 19): the Pick many bar's chips ask by id, so Move to top moves the row it names.

Applied to whatever app-1 bundle the base carries, then relinked. Idempotent. Run by scripts/round-11250-prep.sh.
"""
import hashlib, glob, os, sys

OLD_CALLS = ['qPicked.indexOf(it) >= 0', 'qPicked.indexOf(it) < 0']
NEW_CALLS = ['qPickHas(it) >= 0', 'qPickHas(it) < 0']
ANCHOR = '  function qPickHas(item) {'
COMMENT = '''  // Round 11250 (worker 19): the Pick many chips asked whether a queue row was picked with qPicked.indexOf(it), an
  // identity test, and qPicked holds the row objects the list was decorated with - so once lib.queue was rebuilt (a merge
  // in saveLib replaces every row object) the test found nothing, the chip did its work on no rows, and it still said
  // "Moved to the top of the queue." over an unchanged queue. Measured on main: picked ["ccccccccccc"], lib.queue holding
  // the same id, lib.queue.indexOf(picked) === -1, and Move to top changing neither the store nor the page. Every chip on
  // that bar now asks by id, which is what qPickHas has always done: Keep only picked, Play next, Move to end, Remove,
  // Copy picked and Move to top all shared the test.
''' + ANCHOR

NOTE = """

## Round 11250 - the Pick many chips asked by identity, so six of them did nothing and said they had

The Pick many bar's chips asked whether a queue row was picked with `qPicked.indexOf(it)` - an identity test against row
objects, while `qPicked` holds the objects the list was decorated with. Once `lib.queue` is rebuilt (a merge in `saveLib`
replaces every row object, which is the normal life of a queue in this app), `indexOf` finds nothing: the chip does its
work on no rows and still speaks its sentence.

Found from the sentence: with pick mode on, picking the last row and pressing Move to top said "Moved to the top of the
queue." over a queue that did not change. Proved with a probe build carrying a hook inside the closure, discarded after
the run: picked `["ccccccccccc"]`, `lib.queue` holding the same id, `lib.queue.indexOf(picked) === -1`. Three stories were
ruled out by measurement before the cause was found, and each is worth keeping: a queue can hold a row before the playing
one (seeded [C, A, B] with qcur on A, the page and the store both load it), the library merge does not reorder such a
move back (with cur [C, A, B] against base [A, B, C] the reorder rule makes this tab's order authoritative), and the
handler's own precondition passes or the note would read "Pick some videos first."

The fix is the id test the file already had: fifteen identity sites now ask `qPickHas(it)`. Six chips shared the test -
Keep only picked, Play next, Move to end, Remove, Copy picked and Move to top - so this is one shape at fifteen sites
rather than a Move to top patch, and every one of them was silently doing nothing after a merge.

Two guards, and both are needed. `tests/round11250-the-pick-chips-ask-by-id.test.cjs` fails if any chip goes back to
`indexOf` (bitten by restoring one site; it ignores comment lines, because the round's own explanation names the old
call). `tests/round11250-the-move-to-top-moves-the-picked-row.browser.cjs` presses Move to top and reads `[C, A, B]` off
the store - the static guard alone would pass on a shape that still does nothing, which is the defect this round is about.
"""

def main():
    bundles = sorted(glob.glob('app-1.*.js'))
    if len(bundles) != 1:
        print('apply-11250: expected one app-1 bundle, found %r' % (bundles,), file=sys.stderr)
        return 2
    src = bundles[0]
    s = open(src, encoding='utf-8').read()
    if 'Round 11250 (worker 19): the Pick many chips' not in s:
        hits = sum(s.count(c) for c in OLD_CALLS)
        if hits < 10:
            print('apply-11250: only %d identity sites found in %s' % (hits, src), file=sys.stderr)
            return 3
        for old, new in zip(OLD_CALLS, NEW_CALLS):
            s = s.replace(old, new)
        if s.count(ANCHOR) != 1:
            print('apply-11250: the qPickHas anchor is not unique in %s' % src, file=sys.stderr)
            return 4
        s = s.replace(ANCHOR, COMMENT)
    lane = 'docs/lane-notes/w19.md'
    doc = open(lane, encoding='utf-8').read() if os.path.exists(lane) else '# Lane notes: multi-tab and data integrity (worker 19)\n'
    if '## Round 11250' not in doc:
        open(lane, 'w', encoding='utf-8').write(doc.rstrip('\n') + NOTE)
    name = 'app-1.%s.js' % hashlib.sha1(s.encode('utf-8')).hexdigest()[:10]
    if name != src:
        open(name, 'w', encoding='utf-8').write(s)
        os.remove(src)
    html = open('index.html', encoding='utf-8').read()
    if ('<script src="%s"></script>' % src) in html:
        html = html.replace('<script src="%s"></script>' % src, '<script src="%s"></script>' % name)
    if ('<script src="%s"></script>' % name) not in html:
        print('apply-11250: index.html does not name %s' % name, file=sys.stderr)
        return 5
    open('index.html', 'w', encoding='utf-8').write(html)
    print('files index.html %s tests/round11250-the-pick-chips-ask-by-id.test.cjs tests/round11250-the-move-to-top-moves-the-picked-row.browser.cjs scripts/round-11250-apply.py scripts/round-11250-prep.sh docs/lane-notes/w19.md' % name)
    print('delete %s' % src if name != src else 'delete')
    return 0

if __name__ == '__main__':
    sys.exit(main())

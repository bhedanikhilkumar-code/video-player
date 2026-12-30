#!/usr/bin/env python3
"""Round w17: the Undo on a cleared note puts the note back on screen, not only in the store."""
import glob, sys

OLD = '''        if (curId === id) { b.value = old; noteShown = id; noteFlush(); renderNotes(); } else { notes[id] = old; notesSave(); }'''
NEW = '''        /* Round w17: the undo restored the store and then repainted the card from the in-memory map, which still had no
           note for this video - so the note was back in the store while the box in front of the person stayed empty, and a
           person who pressed Undo saw nothing happen. A device file has no library id, so the test was against the wrong
           key and the undo took the "another video" branch: the note went back to the store and the card was never told.
           The test is against the note's own key now, and the map is restored before the repaint. */
        var nowKey13904 = (typeof window.__vpNoteKey10490 === "function" ? window.__vpNoteKey10490() : curId);
        if (nowKey13904 === id) { notes[id] = old; b.value = old; noteShown = id; noteFlush(); renderNotes(); } else { notes[id] = old; notesSave(); }'''

def main():
    files = [f for f in glob.glob('app-1.*.js') if 'the map is restored first' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-noteundo-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(OLD)
    if n != 1:
        sys.exit('w17-noteundo-apply: anchor occurs %d times in %s' % (n, path))
    open(path, 'w', encoding='utf-8').write(text.replace(OLD, NEW, 1))
    print('w17-noteundo-apply: patched ' + path)

if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Round w30, third round: the card speaks for the batch, the row for its own file.

Run from the tree root. It edits app-2 in place; the prep then relinks it (scripts/vp-relink.cjs).

Two edits, both in queueResult9061:
  1. the batch counts what arrived (done - gone), and the card never writes the per-file Save-link sentence;
  2. when nothing arrived and nothing failed, the card says nothing at all.
"""
import glob
import sys

ANCHOR_A = '    statusEl.textContent = failed'

NEW_A = '''    /* Round w30: the card speaks for the batch, the row speaks for its own file. A finished task whose Save link the
       check found gone is not a file that arrived, so the batch counts what arrived - and the per-file sentence stays
       with the row that owns it instead of being repeated here. When nothing arrived and nothing failed, the rows have
       already said why, so the card says nothing rather than claiming a batch that did not land. */
    var arrivedW30 = done - gone;
    if (!failed && !arrivedW30) { statusEl.textContent = ""; return; }
    statusEl.textContent = failed'''

ANCHOR_B = ''': gone && gone === done ? T("Save link is no longer available. Download again from this row.")
      : done === 1 ? T("The download finished.") : T("{done} downloads finished.").replace("{done}", done);'''

NEW_B = ''': arrivedW30 === 1 ? T("The download finished.") : T("{done} downloads finished.").replace("{done}", arrivedW30);'''


def main():
    files = [f for f in glob.glob('app-2.*.js') if 'arrivedW30' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w30-download-apply: expected one app-2 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    for anchor, new, name in ((ANCHOR_A, NEW_A, 'A'), (ANCHOR_B, NEW_B, 'B')):
        n = text.count(anchor)
        if n != 1:
            sys.exit('w30-download-apply: anchor %s occurs %d times in %s' % (name, n, path))
        text = text.replace(anchor, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w30-download-apply: patched ' + path)


if __name__ == '__main__':
    main()

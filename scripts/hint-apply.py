#!/usr/bin/env python3
"""Round w17 (field hints): tie a static help sentence to the field it explains.

Run from the tree root after the prep has reset to the base. Three substitutions, each asserted to occur exactly once:
two in the bundle index.html names, one in index.html itself.
"""
import glob
import sys

BUNDLE_EDITS = [
    ('<textarea id="mediaExportPreview349" readonly rows="5" spellcheck="false"></textarea>',
     '<textarea id="mediaExportPreview349" aria-describedby="mediaExportSnapshot349" readonly rows="5" spellcheck="false"></textarea>'),
    ('<input id="lcOffset445" type="number" min="-3600" max="3600" step="0.001" value="0" style="width:100%;max-width:180px">',
     '<input id="lcOffset445" aria-describedby="lcOffsetHint445" type="number" min="-3600" max="3600" step="0.001" value="0" style="width:100%;max-width:180px">'),
]
HTML_EDITS = [
    ('placeholder="https://youtube.com/watch?v=..." aria-label="YouTube link">',
     'placeholder="https://youtube.com/watch?v=..." aria-label="YouTube link" aria-describedby="linkHint">'),
]


def patch(path, edits):
    text = open(path, encoding='utf-8').read()
    for old, new in edits:
        n = text.count(old)
        if n != 1:
            sys.exit('hint-apply: anchor occurs %d times in %s: %r' % (n, path, old[:60]))
        text = text.replace(old, new, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('hint-apply: patched ' + path)


def main():
    files = [f for f in glob.glob('app-1.*.js') if 'mediaExportSnapshot349" readonly' not in open(f, encoding='utf-8', errors='replace').read()]
    if len(files) != 1:
        sys.exit('hint-apply: expected one app-1 bundle without the fix, found %r' % (files,))
    patch(files[0], BUNDLE_EDITS)
    patch('index.html', HTML_EDITS)


if __name__ == '__main__':
    main()

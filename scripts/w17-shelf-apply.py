#!/usr/bin/env python3
"""Round w17: a long file name ellipsizes instead of pushing the meta line onto its own row."""
import glob, sys
ANCHOR = '.rec-sub{display:block;font-size:0.75rem;opacity:.72;margin-top:2px}'
ADD = '.pl-top{flex-wrap:nowrap}.pl-name{flex:1 1 auto;min-width:0}.rec-sub{flex:0 0 auto}'
def main():
    files = [f for f in glob.glob('app-1.*.js') if 'flex-wrap:nowrap}.pl-name' not in open(f, encoding='utf-8').read()]
    if len(files) != 1:
        sys.exit('w17-shelf-apply: expected one app-1 bundle without this fix, found %r' % (files,))
    path = files[0]
    text = open(path, encoding='utf-8').read()
    n = text.count(ANCHOR)
    if n != 1:
        sys.exit('w17-shelf-apply: anchor occurs %d times in %s' % (n, path))
    text = text.replace(ANCHOR, ANCHOR + ADD, 1)
    open(path, 'w', encoding='utf-8').write(text)
    print('w17-shelf-apply: patched ' + path)
if __name__ == '__main__':
    main()

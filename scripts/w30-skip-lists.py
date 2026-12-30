#!/usr/bin/env python3
"""Round w30, tenth round: a second skip link, for the lists.

Run from the tree root. It edits index.html and app-1 in place; the prep then relinks the bundle.

The page carries 790 tabbable stops. The one skip link ("Skip to the player") lands on the player; everything below it - the
search box over the queue, favourites, Watch later, history, the archive - is reachable only by tabbing through the whole
page. Measured on main: from the top, the library search box is the 6325th pixel down and nothing before the queue jumps to
it. A second skip link next to the first, with its own words in both languages, makes that jump one Tab and one Enter.
"""
import glob
import sys

LINK_OLD = '<a class="skip-link" id="skipLink" href="#player">Skip to the player</a>'
LINK_NEW = (LINK_OLD + '\n'
    '<a class="skip-link" id="skipLib" href="#libSearch">Skip to your videos</a>')

import re as _re
TR_RE = _re.compile(r'Object\.assign\(TR_MSG, \{"Skip to the player": \[[^\]]*\]\}\);')
TR_NEW_WORDS = '  Object.assign(TR_MSG, {"Skip to your videos": ["\u0905\u092a\u0928\u0947 \u0935\u0940\u0921\u093f\u092f\u094b \u092a\u0930 \u0938\u0940\u0927\u0947 \u091c\u093e\u090f\u0902", "\u0aa4\u0aae\u0abe\u0ab0\u0abe \u0ab5\u0ac0\u0aa1\u0abf\u0aaf\u0acb \u0aaa\u0ab0 \u0ab8\u0ac0\u0aa7\u0abe \u0a9c\u0abe\u0a93"]});'

html = open('index.html', encoding='utf-8').read()
if 'id="skipLib"' in html:
    print('w30-skip-lists: index.html already carries the link')
else:
    if html.count(LINK_OLD) != 1:
        sys.exit('w30-skip-lists: the skip link matched %d times - the page moved' % html.count(LINK_OLD))
    open('index.html', 'w', encoding='utf-8').write(html.replace(LINK_OLD, LINK_NEW, 1))
    print('w30-skip-lists: index.html edited')

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-skip-lists: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()
if '"Skip to your videos"' in s:
    print('w30-skip-lists: %s already carries the words' % path)
    raise SystemExit(0)
if len(TR_RE.findall(s)) != 1:
    sys.exit('w30-skip-lists: the translation anchor matched %d times - the bundle moved' % len(TR_RE.findall(s)))
open(path, 'w', encoding='utf-8').write(TR_RE.sub(lambda m: m.group(0) + '\n' + TR_NEW_WORDS, s, count=1))
print('w30-skip-lists: %s edited' % path)

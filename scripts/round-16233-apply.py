#!/usr/bin/env python3
# 16233 (w11): the rating row marks only the chosen star as pressed.
import hashlib, io, os, re, sys

NUM = sys.argv[1] if len(sys.argv) > 1 else '16233'
OLD = ('      b.classList.toggle("on", k < r);\n'
       '      b.setAttribute("aria-pressed", k < r ? "true" : "false");')
NEW = ('      b.classList.toggle("on", k < r);\n'
       '      /* Round ' + NUM + ' (w11): the fill and the pressed state were the same test, so a 4-star rating left the\n'
       '         three lower stars announcing themselves as pressed - four toggle buttons pressed at once, and nothing\n'
       '         saying which one is the rating. Measured on the base: after tapping 4 stars the store held\n'
       '         {"dQw4w9WgXcQ":4} and the chips read true,true,true,true,false. The fill stays k < r; only the star the\n'
       '         person chose is pressed. */\n'
       '      b.setAttribute("aria-pressed", k + 1 === r ? "true" : "false");')

html = io.open('index.html', encoding='utf8').read()
if 'k + 1 === r ? "true" : "false"' in html:
    print('apply: the rating row already marks one star')
else:
    if html.count(OLD) != 1:
        print('apply: REFUSED - the rating row paint is in %d places' % html.count(OLD))
        sys.exit(4)
    html = html.replace(OLD, NEW)
    io.open('index.html', 'w', encoding='utf8', newline='\n').write(html)
    print('apply: the rating row marks one star')
sys.exit(0)

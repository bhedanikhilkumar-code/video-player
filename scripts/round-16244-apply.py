#!/usr/bin/env python3
# 16244 (w11): the rating row says the chosen rating in its own label, and the round carries package.json.
import io, sys

NUM = sys.argv[1] if len(sys.argv) > 1 else '16244'
OLD = '    row.setAttribute("aria-label", T("Rate this video"));'
NEW = ('    /* Round ' + NUM + ' (w11): only the chosen star reports pressed (round 16233), and the row itself still said\n'
       '       just "Rate this video" - so a person who landed on the group heard what the row is for and not what is\n'
       '       set. The label now carries the rating in the app\'s own translated words, and reads as the plain label\n'
       '       again once the rating is cleared. */\n'
       '    row.setAttribute("aria-label", T("Rate this video") + (r ? " - " + r + " " + T(r > 1 ? "stars" : "star") : ""));')

html = io.open('index.html', encoding='utf8').read()
if 'T("Rate this video") + (r ?' in html:
    print('apply: the rating row already names the chosen rating')
else:
    if html.count(OLD) != 1:
        print('apply: REFUSED - the rating row label is in %d places' % html.count(OLD))
        sys.exit(4)
    io.open('index.html', 'w', encoding='utf8', newline='\n').write(html.replace(OLD, NEW))
    print('apply: the rating row names the chosen rating')
sys.exit(0)

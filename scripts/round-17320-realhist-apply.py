#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else 'REPAIR'
P = 'tests/round8731-two-stats-lines-speak-the-readers-language.browser.cjs'
t = io.open(P, encoding='utf8').read()
if 'vvvvvvvvvv1' in t:
    print('apply: already real ids'); sys.exit(0)
OLD = "id: 'v1'"
NEW = "id: 'vvvvvvvvvv1'"
if t.count(OLD) != 1:
    print('apply: REFUSED - the seed id is in %d places' % t.count(OLD)); sys.exit(4)
t = t.replace(OLD, NEW)
MARK = ("// Round " + NUM + " (w11): the history row this guard seeds used id 'v1', which the app's validItem() drops, so the totals\n"
        "// line it checks was built from an EMPTY history - the language assertion covered a degenerate case. The id is a real\n"
        "// 11-character one now, so the line carries real numbers in the chosen language.\n")
io.open(P, 'w', encoding='utf8', newline='\n').write(MARK + t)
print('apply: the stats-language guard seeds a real history row')

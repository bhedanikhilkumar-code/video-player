#!/usr/bin/env python3
import io, sys
NUM = sys.argv[1] if len(sys.argv) > 1 else '17143'
P = 'tests/round12411-a-refused-moment-write-keeps-the-list-true.browser.cjs'
OLD = "const rows = (s) => (String(s).match(/\\u25B6/g) || []).length;"
NEW = ("// Round " + NUM + " (w11): this counted rows by counting the \u25b6 glyph in the list's text, and the row stopped carrying that\n"
       "// glyph (measured: the list reads \" 0:05 \u00b7 intro\U0001F517\"), so the guard went red on the base with the moment sitting right\n"
       "// there. It counts the list's own rows in the page instead, which is what the sentence always meant.\n"
       "const rows = (p) => p.evaluate(() => { const m = document.getElementById('markList'); return m ? [...m.children].filter((c) => !c.classList.contains('mark-x')).length : 0; });")
t = io.open(P, encoding='utf8').read()
if ('Round ' + NUM) in t:
    print('apply: already counts rows in the page')
else:
    if t.count(OLD) != 1:
        print('apply: REFUSED - the glyph counter is in %d places' % t.count(OLD)); sys.exit(3)
    t = t.replace(OLD, NEW)
    n = t.count('rows(afterAdd)') + t.count('rows(afterDel)') + t.count('rows(')
    t = t.replace('rows(afterAdd)', 'await rows(p)').replace('rows(afterDel)', 'await rows(p)').replace('rows(rowNext)', 'await rows(p)')
    io.open(P, 'w', encoding='utf8', newline='\n').write(t)
    print('apply: counts rows in the page (%d call sites)' % n)
sys.exit(0)

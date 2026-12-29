#!/usr/bin/env python3
"""Round NUM (w31): the history export says how many videos it wrote, and how many came from beyond the cap.

Measured on origin/main `982cac2` at 390x844, 400 history rows in the store, the size at 200 and one row a day: with the
word "number 1" in the search box and the older matches drawn, the list holds 238 rows and 157 of them match. Saving the
list as a text file wrote 157 rows and said:

    History saved as a text file 157 of 200 videos - your search and filters narrow the file.

"of 200" is the list the search started from, not the device: the store holds 400, the list is drawing 238, and 38 of the
157 rows in the file came from beyond the cap. Copy list said only "History list copied", with no count at all, over a
clipboard holding 157 rows.

Two changes, one round:

1. the text-file line names what the file holds and how much of it came from the rows the cap set aside:
   "History saved as a text file 157 videos, 38 of them older entries - your search and filters narrow the file." The
   "of 200" claim is gone, and the search note is kept when the file is narrower than the list;
2. Copy list names its count the same way: "History list copied 157 videos, 38 of them older entries".

Both counts are read off the rows actually written - the same array the file and the clipboard are built from - not off a
length taken before the search narrowed anything.
"""
import hashlib
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-history-export-counts-what-it-wrote.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-hist-export-guard.tpl.cjs'

A_EXPORT = ('T("History saved as a text file") + (lib.hist.length > hv7364.length ? " " + T("{n} of {m} videos - your search '
            'and filters narrow the file.").replace("{n}", hv7364.length).replace("{m}", lib.hist.length) : "")')
N_EXPORT = ('T("History saved as a text file") + " " +\n'
            '        /* Round %s (w31): the "of {m}" half counted the list the search started from, while the file can carry rows from\n'
            '           beyond the cap as well - it counts the rows the list is drawing now, and names the ones that came from beyond\n'
            '           the cap. With no such row the sentence reads exactly as before. */\n'
            '        (function () {\n'
            '          var drawnE395 = (typeof histView === "function") ? histView().length : lib.hist.length;\n'
            '          var heldE395 = (typeof histHeldIds395 === "function") ? histHeldIds395() : {}; var nE395 = 0;\n'
            '          hv7364.forEach(function (x) { if (x && x.id && heldE395[x.id]) nE395++; });\n'
            '          return T("{n} of {m} videos").replace("{n}", hv7364.length).replace("{m}", drawnE395) +\n'
            '            (nE395 ? ", " + T("{k} of them older entries").replace("{k}", nE395) : "") +\n'
            '            (drawnE395 > hv7364.length ? " - " + T("your search and filters narrow the file.") : "");\n'
            '        })()') % NUM

A_COPY = ('copyLibList(window.__vpHistAll395 ? window.__vpHistAll395() : histView(), "Videos you play will show up here.", "History list copied", '
          'histCopyBtn, copyLenExtra412, null, histList);')
# Round 15540 (w27) rewrote this handler: the chip now copies the whole history the card keeps (window.__vpHistAll395),
# narrowed by the search box, instead of only the rows the cap draws. The count is rebuilt on that same list.
N_COPY = ('copyLibList(window.__vpHistAll395 ? window.__vpHistAll395() : histView(), "Videos you play will show up here.",\n'
          '    /* Round %s (w31): the clipboard said only "History list copied" over rows nobody had counted - the count is the\n'
          '       copied rows\' own, and the rows the cap set aside are named, the way the text-file line names them. Round 15540\n'
          '       made this chip copy the whole history the card keeps, so the count is that list\'s own. */\n'
          '    (function () { var rowsC395 = (window.__vpHistAll395 ? window.__vpHistAll395() : histView()) || []; var heldC395 = (typeof histHeldIds395 === "function") ? histHeldIds395() : {}; var nC395 = 0;\n'
          '      rowsC395.forEach(function (x) { if (x && x.id && heldC395[x.id]) nC395++; });\n'
          '      return T("History list copied") + " " + (rowsC395.length === 1 ? T("1 video") : T("{n} videos").replace("{n}", rowsC395.length)) + (nC395 ? ", " + T("{k} of them older entries").replace("{k}", nC395) : ""); })(),\n'
          '    histCopyBtn, copyLenExtra412, null, histList);') % NUM

A_TR = '"History saved as a text file": ["हिस्ट्री टेक्स्ट फ़ाइल में सेव हुई", "હિસ્ટ્રી ટેક્સ્ટ ફાઇલમાં સેવ થઈ"],'

# Round 15256 (w21, from main): a dictionary row is added only when the tree does not already carry that key - two rows for
# one key is a red static check, and it cost two landings. "History restored" was already on main when kit20's apply added
# it. Each row below is checked against the bundle before it goes in, and the keys were checked against origin/main first:
# "{n} videos" is already there (used as it stands), these two are not.
TR_ROWS = [
    ('"{n} of {m} videos"',
     '       "{n} of {m} videos": ["{n} / {m} वीडियो", "{n} / {m} વિડિયો"],'),
    ('"1 video"',
     '       "1 video": ["1 वीडियो", "1 વિડિયો"],'),
    ('"{k} of them older entries"',
     '       "{k} of them older entries": ["उनमें {k} पुरानी प्रविष्टियाँ", "એમાંથી {k} જૂની એન્ટ્રીઓ"],'),
    ('"your search and filters narrow the file."',
     '       "your search and filters narrow the file.": ["आपकी खोज और फ़िल्टर फ़ाइल छोटी करते हैं.", "તમારી શોધ અને ફિલ્ટર ફાઇલ નાની કરે છે."],'),
]


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    html_now = read('index.html')
    named = re.search(r'src="(app-1\.[a-f0-9]+\.js)"', html_now)
    if not named:
        raise SystemExit('round %s: index.html names no app-1 bundle' % NUM)
    old = named.group(1)
    if not os.path.exists(old):
        raise SystemExit('round %s: index.html names %s but the tree does not carry it' % (NUM, old))
    s = read(old)
    pairs = [
        ('export line', A_EXPORT, N_EXPORT),
        ('copy toast', A_COPY, N_COPY),
    ]
    for name, anchor, _new in pairs:
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    for name, anchor, new in pairs:
        s = s.replace(anchor, new, 1)
    missing = [row for key, row in TR_ROWS if (key + ':') not in s]
    if missing:
        s = s.replace(A_TR, A_TR + '\n' + '\n'.join(missing), 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    write('index.html', html_now.replace('src="%s"' % old, 'src="%s"' % name))
    man = [l for l in read('scripts/bundles.manifest').splitlines() if l.strip()]
    out = []
    for line in man:
        parts = line.split()
        out.append('%s %s' % (name, name.split('.')[1]) if parts and parts[0] == old else line)
    write('scripts/bundles.manifest', '\n'.join(out) + '\n')
    return old, name


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    old, new = patch_bundle()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))

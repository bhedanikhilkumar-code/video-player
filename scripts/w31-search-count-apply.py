#!/usr/bin/env python3
"""Round NUM (w31): the library search counts every favourite that matches, not the 150 rows the list draws.

Measured on origin/main `f086174111` at 390x844: the search summary's per-list parts counted the rows each list drew.
The favourites list draws at most FAV_MATCH_CAP10014 (150) rows at a time, so a word matching more than 150 favourites
reported 150: with 151 matching favourites the line read "Showing 150 of 201 · Favourites 150", with 200 it read
"Favourites 150", with 400 it read "Favourites 150". At 149 and 150 the line was right, which is what makes the cap the
cause rather than the count.

One change, three parts:
1. The favourites part takes fvShow9882.length - every favourite the word matched, built in one pass over the store -
   instead of the drawn rows.
2. The bracket note that explains why the parts can add up to more than the headline said "a video can be in more than one
   list" for that difference too. With the parts now counting matches, the cap needs its own sentence: "the favourites list
   shows 150 at a time".
3. Both sentences carry Hindi and Gujarati strings.

Measured after: 149 -> "Favourites 149", 150 -> "Favourites 150", 151 -> "Favourites 151 (the favourites list shows 150 at
a time)", 200 -> "Favourites 200", 400 -> "Favourites 400"; clearing the box returns the line to its usual state.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-search-counts-every-favourite-not-the-drawn-rows.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-search-count-guard.tpl.cjs'

OLD_NOTE = '      + (function () { var rows5555 = 0; for (var i5555 = 0; i5555 < parts.length; i5555++) rows5555 += (parts[i5555].n || 0);\n           return rows5555 > Object.keys(shownIds9872).length ? " (" + T("a video can be in more than one list") + ")" : ""; })()'
NEW_NOTE = '      + (function () { var rows5555 = 0; for (var i5555 = 0; i5555 < parts.length; i5555++) rows5555 += (parts[i5555].n || 0);\n           if (rows5555 <= Object.keys(shownIds9872).length) return "";\n           /* Round NUM (w31): the note gave one reason for the parts adding up to more than the headline, and with the\n              favourites part now counting every match it has a second one: that list draws at most FAV_MATCH_CAP10014\n              rows, so a word matching 400 favourites reads "Favourites 400" beside "Showing 150". Saying "a video can be\n              in more than one list" there was the wrong reason; the cap gets its own sentence. */\n           if (q && inScope("favs") && fvShow9882.length > FAV_MATCH_CAP10014) {\n             return " (" + T("the favourites list shows {n} at a time").replace("{n}", FAV_MATCH_CAP10014) + ")";\n           }\n           return " (" + T("a video can be in more than one list") + ")"; })()'
OLD_PART = '        if (parts.length > partsBefore11325) parts.length = partsBefore11325;\n        parts.push(part5555(favList, "Favourites", favsShown5651));\n      }\n    }'
NEW_PART = '        if (parts.length > partsBefore11325) parts.length = partsBefore11325;\n        parts.push(part5555(favList, "Favourites", fvShow9882.length));\n      }\n    }\n    /* Round NUM (w31): the favourites part counted the rows the list drew, and that list draws at most\n       FAV_MATCH_CAP10014 (150) at a time - so a word matching 400 favourites read "Favourites 150", and every search\n       over a big library under-reported as soon as the cap was hit (measured: 151, 200 and 400 matches all read 150).\n       fvShow9882 already holds every favourite the word matched, built in one pass over the store, so the part counts\n       that: the exact number, not the drawn rows and not an "at least". */\n    if (q && inScope("favs")) {\n      for (var pf = 0; pf < parts.length; pf++) {\n        if (parts[pf].el === favList) { parts[pf] = part5555(favList, "Favourites", fvShow9882.length); break; }\n      }\n    }'
TR_OLD = '"Showing ": ["दिख रहे ", "દેખાય છે "],'
TR_NEW = '"Showing ": ["दिख रहे ", "દેખાય છે "],\n   "the favourites list shows {n} at a time": ["पसंदीदा सूची एक बार में {n} ही दिखाती है.", "પસંદીદા યાદી એક સાથે {n} જ બતાવે છે."],'


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_bundle():
    olds = sorted(subprocess.check_output(['git', 'ls-files', 'app-1.*.js']).decode().split())
    if len(olds) != 1:
        raise SystemExit('round %s: expected one app-1 bundle, found %r' % (NUM, olds))
    old = olds[0]
    s = read(old)
    for name, anchor in (('note block', OLD_NOTE), ('favourites part', OLD_PART), ('translation line', TR_OLD)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(OLD_NOTE, NEW_NOTE.replace('NUM', NUM), 1)
    s = s.replace(OLD_PART, NEW_PART.replace('NUM', NUM), 1)
    s = s.replace(TR_OLD, TR_NEW, 1)
    data = s.encode('utf-8')
    name = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
    open(name, 'wb').write(data)
    os.remove(old)
    html = read('index.html')
    if html.count('src="%s"' % old) != 1:
        raise SystemExit('round %s: index.html does not name %s once' % (NUM, old))
    write('index.html', html.replace('src="%s"' % old, 'src="%s"' % name))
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
    print('applied round %s: %s -> %s, guard %s' % (NUM, old, new, GUARD))

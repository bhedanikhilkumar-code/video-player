#!/usr/bin/env python3
"""Round w30, eighth round: the search finds the name the list shows.

Run from the tree root. It edits app-1 in place; the prep then relinks it (scripts/vp-relink.cjs).

One edit, in libHay10014For - the match text the library search builds for a row. It was the stored title, the video
id and the custom name. A row with no title and no custom name prints a name of its own - "Video <id>" - built at
render time by buildItem, and that name was never in the match text. Measured on main: two links queued, both rows
read "Video aaaaaaaaaaa" and "Video zzzzzzzzzzz"; typing "Video", "video" or "Video a" into the search box hid both
rows and the status line said "Nothing matches. Try another word." about a row on screen; the id alone found it.
The same fallback the row builds joins the match text now, in the row's own language. It is read outside the cache
because the language can change under a cached haystack.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-search-shown-name: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

OLD = ('      hit = { t: it.title, n: name, h: ((it.title || "") + " " + (it.id || "") + " " + name).toLowerCase() };\n'
       '      libHay10014[id] = hit;\n'
       '    }\n'
       '    return hit.h;\n'
       '  }')

NEW = ('      hit = { t: it.title, n: name, h: ((it.title || "") + " " + (it.id || "") + " " + name).toLowerCase() };\n'
       '      libHay10014[id] = hit;\n'
       '    }\n'
       '    /* Round w30 (search): a row with no title and no custom name prints a name of its own - "Video <id>" - built\n'
       '       by buildItem, and the search box never knew that name: typing the words the list showed found nothing and the\n'
       '       status line said "Nothing matches. Try another word." about a row on screen. The fallback the row builds joins\n'
       '       the match text, in the row\'s own language. It is read outside the cache because the language can change under\n'
       '       a cached haystack. */\n'
       '    var shownW30 = (hit.t || name) ? "" : " " + (T("Video ") + id).toLowerCase();\n'
       '    return shownW30 ? hit.h + shownW30 : hit.h;\n'
       '  }')

if NEW in s:
    print('w30-search-shown-name: already applied to %s' % path)
    raise SystemExit(0)
if s.count(OLD) != 1:
    sys.exit('w30-search-shown-name: the anchor matched %d times - the bundle moved' % s.count(OLD))
s = s.replace(OLD, NEW, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-search-shown-name: edited %s' % path)

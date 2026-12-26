#!/usr/bin/env python3
"""Round NUM (w31): the favourites merge asks a set instead of rescanning the list it is growing.

Measured on origin/main at 390x844 with the app's own rows-examined counter (round 12466) on, importing a 10,000-favourite
backup: 20,646 library lookups examined 50,005,390 rows to merge 10,000 rows. The merge asked findIn(lib.favs, x.id) for
every row it was about to add, over a list that grew to 10,000 - 5,000 rows examined per row imported. It was the quadratic
half of the import's per-row cost, the half the wall clock hid behind a 420 ms constant repaint.

One change: the ids already in the library go into a Set once, and each row is a membership test after that. Same rule, same
order, same rows kept.

Measured after: 5,390-10,390 rows examined (1 per row imported), import 1,111-1,197 ms from 1,550-1,671 ms, and the store
still holds all 10,000 with the summary still saying so.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-the-favourites-merge-does-not-rescan-the-list.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-favs-merge-guard.tpl.cjs'

OLD = ('        fv.forEach(function (x) { if (validItem(x) && findIn(lib.favs, x.id) < 0) { var fo284 = { id: x.id, '
       'title: typeof x.title === "string" ? x.title : "", pin: x.pin === true }; if (typeof x.why === "string" && x.why.trim()) '
       'fo284.why = x.why.slice(0, 200); lib.favs.push(fo284); fn++; } });')
NEW = ('        /* Round " + NUM + " (w31): the merge asked findIn(lib.favs, x.id) for every row it was about to add, over a list\n'
       '           that grew to the size of the import - a 10,000-row backup examined 50,005,390 rows to merge itself. The ids\n'
       '           already here go into a set once; after that a row is a membership test. Same rule, same order. */\n'
       '        var haveFv9847 = new Set();\n'
       '        lib.favs.forEach(function (r9847) { if (r9847 && typeof r9847.id === "string") haveFv9847.add(r9847.id); });\n'
       '        fv.forEach(function (x) { if (validItem(x) && !haveFv9847.has(x.id)) { var fo284 = { id: x.id, title: typeof x.title === "string" ? x.title : "", pin: x.pin === true }; if (typeof x.why === "string" && x.why.trim()) fo284.why = x.why.slice(0, 200); lib.favs.push(fo284); haveFv9847.add(x.id); fn++; } });')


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
    if s.count(OLD) != 1:
        raise SystemExit('round %s: the favourites merge line appears %d times' % (NUM, s.count(OLD)))
    s = s.replace(OLD, NEW.replace('NUM', NUM), 1)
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

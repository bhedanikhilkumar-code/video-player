#!/usr/bin/env python3
"""Round NUM (w31): clearing a big list no longer builds a recently-removed bin of thousands on the way.

Measured on origin/main at 390x844: clearing 10,000 favourites blocked the page for one long task of 1,468-1,488 ms. The
profile put 1,030 ms of it in binTrack - the code that fills the "recently removed" list. That list holds 20 (BIN_CAP),
but the track unshifted one entry per removal and only cut the list to 20 at the end, so a clear of 10,000 rows grew it
to 10,000 entries and ran a filter over a list that grew with them: about 50 million comparisons.

One change: the 20-entry cap is kept on every insert, and what falls off is counted in the same place as before, so the
bin panel's "older entries were dropped" line still says the same thing. The bin ends with the same 20 entries, and Undo
still restores all 10,000.

Measured after: the clear's longest long task is 334-349 ms (from 1,468-1,488 ms), the store still ends with 0 favourites,
the bin holds 20, and Undo brings back all 10,000 with no duplicates.
"""
import hashlib
import io
import os
import re
import subprocess
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-clearing-a-big-list-does-not-build-a-bin-of-thousands.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-bin-cap-guard.tpl.cjs'

OLD = '''        added.forEach(function (a) { binItems = binItems.filter(function (b) { return !(b.list === a.list && b.item.id === a.item.id); }); binItems.unshift(a); });
        // Round 8240: the cap pushes the oldest entry out, and nothing said so. It is counted here and said in the
        // bin panel rather than as a toast, because a toast would replace the Undo note for the removal just made.
        var beforeCap8240 = binItems.length;
        binItems = binItems.slice(0, BIN_CAP); binSave();
        if (beforeCap8240 > BIN_CAP) binDropped8240 += beforeCap8240 - 20;'''
NEW = '''        /* Round NUM (w31): the bin holds 20, but this loop grew it to one entry per removal and only cut it at the end -
           so clearing a 10,000-row list unshifted 10,000 entries and filtered a list that grew with them: about 50
           million comparisons, measured as a single 1,468 ms long task (1,030 ms of it here) on a clear of 10,000
           favourites. The cap is kept on every insert now, and what falls off is counted in the same place as before. */
        var dropped9847 = 0;
        added.forEach(function (a) {
          binItems = binItems.filter(function (b) { return !(b.list === a.list && b.item.id === a.item.id); });
          binItems.unshift(a);
          if (binItems.length > BIN_CAP) { dropped9847 += binItems.length - BIN_CAP; binItems.length = BIN_CAP; }
        });
        // Round 8240: the cap pushes the oldest entry out, and nothing said so. It is counted here and said in the
        // bin panel rather than as a toast, because a toast would replace the Undo note for the removal just made.
        var beforeCap8240 = binItems.length;
        binItems = binItems.slice(0, BIN_CAP); binSave();
        if (beforeCap8240 > BIN_CAP) binDropped8240 += beforeCap8240 - 20;
        if (dropped9847) binDropped8240 += dropped9847;'''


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
        raise SystemExit('round %s: the bin track loop appears %d times' % (NUM, s.count(OLD)))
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

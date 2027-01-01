#!/usr/bin/env python3
"""Round <N> (w31): Trim old history reaches the rows the size set aside.

Measured on the tip that carries 16278, at 390x844, the history size at 20, the store holding 20 recent rows and 5 rows
watched 40 days ago that the size set aside:

  "Trim old history" said "Nothing in history is older than 30 days." and removed nothing - the store came back with all
  25 rows, the five old ones still in it, and the line under the list was false.

The trim walked lib.hist, the rows the list draws. The rows the size set aside are in the device's history too, and they
are the oldest ones, so a history with a size set almost always has them.

One change: the old rows the size set aside go into the list first, and that list is written down before the trim runs, so
the trim removes them with the rest, the store drops them, and the Undo brings back exactly what was there.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'oldHeldTODAY'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-trim-old-history-reaches-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-trim-old-guard.tpl.cjs'

A_TRIM = '    var cutoff = Date.now() - 30 * 86400000, snap = lib.hist.slice();'
N_TRIM = ('    var cutoff = Date.now() - 30 * 86400000;\n'
          '    /* Round %s (w31): the trim walked the rows the list draws, and the oldest rows are the ones the size sets\n'
          '       aside - so five rows watched 40 days ago sat in the store while the line said "Nothing in history is older\n'
          '       than 30 days." (measured at 390x844, size 20: store 25, 5 of them old, nothing removed). The old rows the\n'
          '       size set aside go into the list first and that list is written down, so the trim below removes them with the\n'
          '       rest and the store drops them; the snapshot it keeps is the whole history it was given. */\n'
          '    var oldHeldIdsTODAY = [];\n'
          '    if (typeof histHeldNow395 === "function") { var oldHeldTODAY = histHeldNow395().filter(function (h) { return h && typeof h.ts === "number" && h.ts > 0 && h.ts < cutoff; }); if (oldHeldTODAY.length) { oldHeldIdsTODAY = oldHeldTODAY.map(function (x) { return x.id; }); lib.hist = lib.hist.concat(oldHeldTODAY); saveLib(); } }\n'
          '    var snap = lib.hist.slice();') % NUM

A_DROP = '    lib.hist = keep; var okLib7439_10 = saveLib(); renderLib();'
N_DROP = ('    lib.hist = keep;\n'
          '    /* Round %s (w31): the set-aside rows this trim wrote down a moment ago are removed on purpose now - without\n'
          '       this the save keeps a row this tab wrote in the same breath (the 9975/16061 rule) and the five old rows\n'
          '       stayed in the store after the toast said they were gone. */\n'
          '    if (oldHeldIdsTODAY.length && typeof libWroteDrop7472 === "function") libWroteDrop7472(oldHeldIdsTODAY);\n'
          '    var okLib7439_10 = saveLib(); renderLib();') % NUM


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
    if ALREADY_MARKER in s:
        print('round %s: %s already carries this round - nothing to do' % (NUM, old))
        return old, old
    for anchor, replacement, what in ((A_TRIM, N_TRIM, 'trim'), (A_DROP, N_DROP, 'trim save')):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s anchor appears %d times' % (NUM, what, s.count(anchor)))
        s = s.replace(anchor, replacement, 1)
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

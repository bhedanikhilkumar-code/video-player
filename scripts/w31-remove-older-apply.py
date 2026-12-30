#!/usr/bin/env python3
"""Round <N> (w31): Remove older reaches the rows the size set aside.

Measured on the tip that carries 16292, at 390x844, the history size at 20, the store holding 20 recent rows and 5 rows
watched 40 days ago that the size set aside:

  "Remove older" said "Nothing that old in history." and removed nothing - the store came back with all 25 rows, the five
  old ones still in it.

The chip walked lib.hist, the rows the list draws. The rows the size set aside are in the device's history too, and they
are the oldest ones.

One change: the old rows the size set aside go into the list first, and that list is written down before the filter runs,
so the chip removes them with the rest, the store drops them, and the Undo brings back exactly what was there.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'oldHeldIds7493'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-remove-older-reaches-the-rows-the-size-set-aside.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-remove-older-guard.tpl.cjs'

A_ONE = "b.addEventListener('click',function(){var d=parseInt(sel.value,10)||30,cut=Date.now()-d*864e5,snap=lib.hist.slice();"
N_ONE = 'b.addEventListener(\'click\',function(){var d=parseInt(sel.value,10)||30,cut=Date.now()-d*864e5;\n/* Round {N} (w31): the chip walked the rows the list draws, and the rows the size sets aside are in the device\'s\n   history too - and they are the oldest ones, so a history with a size set almost always has them. Measured at\n   390x844, size 20, 20 recent rows drawn and 5 rows 40 days old set aside: "Nothing that old in history." and\n   nothing removed, store 25. They go into the list first and that list is written down, so the filter below takes\n   them with the rest and the store drops them. */\nvar oldHeldIds7493=[];\nif (typeof histHeldNow395 === "function") { var oldHeld7493=histHeldNow395().filter(function(x){return x && typeof x.ts==="number" && x.ts<cut;}); if (oldHeld7493.length) { oldHeldIds7493=oldHeld7493.map(function(x){return x.id;}); lib.hist=lib.hist.concat(oldHeld7493); saveLib(); } }\nvar snap=lib.hist.slice();'.replace("{N}", NUM)

A_TWO = 'lib.hist=keep;var okLib7440_3 = saveLib();renderLib();'
N_TWO = 'lib.hist=keep;\n/* Round {N} (w31): the set-aside rows this chip wrote down a moment ago are removed on purpose now - without this the\n   save keeps a row this tab wrote in the same breath and the five old rows stayed in the store after the note said\n   they were gone. */\nif (oldHeldIds7493.length && typeof libWroteDrop7472 === "function") libWroteDrop7472(oldHeldIds7493);\nvar okLib7440_3 = saveLib();renderLib();'.replace("{N}", NUM)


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
    for anchor, replacement, what in ((A_ONE, N_ONE, 'Remove older'), (A_TWO, N_TWO, 'Remove older save')):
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

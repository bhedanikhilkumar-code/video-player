#!/usr/bin/env python3
"""Round <N> (w31): today's list ticks off a video finished in a row the device holds.

Measured on the tip that carries 15399 and 15380, at 390x844, 240 history rows with today's timestamps, the size at 200,
three videos on today's list whose history rows are all finished today and all beyond the size:

  the card read "0 of 3 done" and offered "Play" on each of the three.

isDone(id) asks histRowById11368() - a map built from lib.hist alone, the rows the list draws. The rows the size set aside
live in histHeld395, so a video finished today whose row is beyond the size never ticks off, and the card's own sentence
("They tick off when you finish them") is false for it.

One change: isDone falls back to the held rows, so a finished video ticks off wherever its row lives.
"""
import hashlib
import io
import os
import re
import sys

ALREADY_MARKER = 'heldT395'
NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-todays-list-ticks-off-a-held-row.browser.cjs' % NUM
TEMPLATE = 'scripts/w31-today-done-guard.tpl.cjs'

A_ISDONE = 'function isDone(id){var hx12569=histRowById11368()[id];if(!hx12569)return false;'
N_ISDONE = ('function isDone(id){var hx12569=histRowById11368()[id];\n'
            '    /* Round %s (w31): histRowById11368 builds its map from lib.hist alone, which carries only the rows the list\n'
            '       draws - the rows the size set aside live in histHeld395. Measured: three videos finished today, every one of\n'
            '       them beyond the size, and the card read "0 of 3 done". */\n'
            '    if(!hx12569&&typeof histHeldNow395==="function"){var heldT395=histHeldNow395();for(var iT395=0;iT395<heldT395.length;iT395++){if(heldT395[iT395]&&heldT395[iT395].id===id){hx12569=heldT395[iT395];break;}}}\n'
            '    if(!hx12569)return false;') % NUM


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
    if s.count(A_ISDONE) != 1:
        raise SystemExit('round %s: the isDone anchor appears %d times' % (NUM, s.count(A_ISDONE)))
    s = s.replace(A_ISDONE, N_ISDONE, 1)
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

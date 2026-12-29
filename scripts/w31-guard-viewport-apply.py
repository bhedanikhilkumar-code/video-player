#!/usr/bin/env python3
"""Round NUM (w31): round 14992's guard runs at the width its header names, and says so.

Round 14992 landed with a guard whose header reads "Measured on the base at 390x844" - and that guard never set a
viewport, so the harness gave it its default window (1280x720) and it measured there. Nothing on screen was wrong: the
counts it pins are the same at both widths (measured on origin/main `b9737ec5`: 149, 150, 151, 200 and 400 all read the
store's own count at 390x844, in the fine-pointer pass and again in the coarse-pointer pass the harness runs at that
width). What was wrong was the guard's own claim about where it measured.

One change: the guard sets {width: 390, height: 844} after boot, its header says that it does and that the harness runs a
second coarse-pointer pass at that width, and its budget grows from 120 s to 240 s to cover both passes (measured: one
full run takes about 86 s at 390, against about 20 s at the default window).
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round14992-the-search-counts-every-favourite-not-the-drawn-rows.browser.cjs'

OLD_HEAD = "// Measured on the base at 390x844: the summary's per-list parts counted drawn rows"
NEW_HEAD = ('// Measured on the base at 390x844 - and since round NUM this guard sets that width itself. Until then the harness\n'
            '// gave it its default window (1280x720), so the guard measured a width its header did not name; at 390 the harness\n'
            '// also runs a second coarse-pointer pass, which the budget below covers.\n'
            '//\n'
            '// The base measurement, unchanged: the summary\'s per-list parts counted drawn rows')

OLD_BUDGET = '// GUARD-BUDGET: 120 s'
NEW_BUDGET = '// GUARD-BUDGET: 240 s'

OLD_BOOT = '''    await boot();
    await p.waitForTimeout(1000);'''
NEW_BOOT = '''    await boot();
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(1000);'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def main():
    s = read(GUARD)
    for name, anchor in (('header', OLD_HEAD), ('budget', OLD_BUDGET), ('boot line', OLD_BOOT)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(OLD_HEAD, NEW_HEAD.replace('NUM', NUM), 1)
    s = s.replace(OLD_BUDGET, NEW_BUDGET, 1)
    s = s.replace(OLD_BOOT, NEW_BOOT, 1)
    write(GUARD, s)
    print('round %s: %s now sets 390x844 and says so' % (NUM, GUARD))


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    main()

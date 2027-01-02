#!/usr/bin/env python3
"""Round N (worker 19): the three ledger rows it was owed, and the phantom row that goes.

10037, 12663 and 12672 landed on 2026-12-19 with no row: their subjects carry the number without the word "Round", which the
repair tool's pattern requires, so the tool reported the ledger clean while the rows were missing. And 99103 is a row for a probe
landing that was never a round, which no commit on main carries.
"""
import re

LEDGER = 'rounds/NUMBERS.md'

ROWS = [
    ('10037', '| 10037 | worker 8 | 2026-12-19 | 10037 (worker 8): the mini dock gets out of the way while the gesture pad is on screen |'),
    ('12663', '| 12663 | worker 8 | 2026-12-19 | 12663 (worker 8): each half of the gesture pad sits on the side it names |'),
    ('12672', '| 12672 | worker 8 | 2026-12-19 | 12672 (worker 8): a guard for the pad\'s gestures and the dock\'s transport at a large default |'),
]
PHANTOM = '| 99103 | w4 | 2026-12-19 | Round 99103 (w4): a probe landing for the seam |'

led = open(LEDGER, encoding='utf-8').read()
removed = False
if PHANTOM in led:
    led = led.replace(PHANTOM + '\n', '').replace(PHANTOM, '')
    removed = True
print('ledger: phantom row 99103 %s' % ('removed' if removed else 'was not there'))

have = set(re.findall(r'^\|\s*(\d{4,6})\s*\|', led, re.M))
added = []
for num, row in ROWS:
    if num in have or row in led:
        print('ledger: %s already has its row' % num)
        continue
    led = led.rstrip('\n') + '\n' + row + '\n'
    added.append(num)
if added or removed:
    open(LEDGER, 'w', encoding='utf-8').write(led)
print('ledger: rows written for %s' % (', '.join(added) if added else 'none'))

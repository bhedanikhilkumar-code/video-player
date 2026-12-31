#!/usr/bin/env python3
"""Round 16748 (w12): the rewind family's guards cannot run in this fleet, and the register says so with the numbers."""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

ROW = """
## Three guards that simulate time, and none of them can run here

The rewind promise is the one this lane has been measuring by hand, so the guards that pin it were run on the tip that carries
round 16720. None of them finishes:

| guard | declares | measured alone here |
| --- | --- | --- |
| `round10700-the-rewind-after-a-long-pause` | nothing (60 s default) | killed at 90 s, then at 240 s, no verdict |
| `round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` | nothing (60 s default) | killed at 120 s, no verdict |
| `round10718-the-long-break-comes-every-fourth-round` | nothing | ~9-10 minutes of wall clock (round 16647's row) |

The reason is the same in all three: they drive the app's own clock forward with a fake timer, and that card costs about 7 s of
wall time per simulated minute - measured directly, 60 simulated seconds in 7.1 s and 180 in 20.3 s. A thirty-second pause is
cheap; the guards around it are not, because each also boots the page, picks a file and reads the result twice.

So the promise these three guards exist to protect has had no colour in this fleet. What it has instead is a measurement:
the 30 s threshold holds (a 20 s pause does not rewind, a 32 s pause rewinds by the chosen number), the chips write and paint,
and the file path now rewinds with the exact-place Undo (rounds 16673 and 16720, with `round16673` as the guard that runs in
46 s). `round16647` is the model for the other three: seed the state the app reads and measure one step instead of the whole
rhythm.

None of the three declares a `GUARD-BUDGET`, so a sweep gives each the 60 s default and kills it - the round13053 and 16510
shape, three times over. They need re-forming, not a bigger budget: a budget that covers nine minutes of clock is a budget no
sweep will ever give them.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## Three guards that simulate time, and none of them can run here' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16748.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16748.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
back = io.open(REG, encoding='utf-8').read()
if '## Three guards that simulate time' not in back:
    sys.exit('carry check failed: the register row is not in the tree')
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: 1/1')

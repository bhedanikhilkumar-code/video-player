#!/usr/bin/env python3
"""Round 16053 (w12): the dock-mini wait gets the room the box actually needs."""
import subprocess, sys, re
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
changed = []
for f in sorted((root / 'tests').glob('*.cjs')):
    s = f.read_text(encoding='utf8', errors='replace')
    if 'is-mini' not in s:
        continue
    edits = []
    for m in re.finditer(r'waitForFunction\((.{0,400}?)is-mini(.{0,300}?)\)', s, re.S):
        t = re.search(r'timeout:\s*(9000|10000)', m.group(0))
        if t:
            edits.append((m.start() + t.start(), m.start() + t.end()))
    if not edits:
        continue
    for start, end in reversed(edits):
        s = s[:start] + 'timeout: 30000' + s[end:]
    f.write_text(s, encoding='utf8')
    changed.append(f.name)
one = root / 'tests/round15201-dock-queue-chips-say-which-video.browser.cjs'
s = one.read_text(encoding='utf8')
old = "contains('is-mini'),null,{timeout:10000}"
if old in s:
    one.write_text(s.replace(old, "contains('is-mini'),null,{timeout:30000}"), encoding='utf8')
    changed.append(one.name)
print('prep: %d guard(s) give the dock-mini wait 30 s' % len(changed))
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf8')
HEAD = '## The dock-mini wait was 9 s on a box that needs 7.6'
SEC = """
## The dock-mini wait was 9 s on a box that needs 7.6

Fourteen guards scroll the page and wait for the dock to become mini, most of them on nine seconds and round15201 on ten. On this
box, alone, that step takes 7.6 seconds - 76 per cent of the budget before anything else is running. Measured with one probe on
one sha, three cases:

- alone: the player's iframe is up 856 ms after the click starts, the click settles at 3.9 s, and the dock-mini step takes
  7654 ms.
- three guards at once: the iframe takes 4.0-4.3 s, the click does not settle inside its 8 s in 3 of 3 runs, and the dock-mini
  step times out in 3 of 3.
- six guards at once: five of the six never boot ("the page did not boot: readyState=loading").

So the wait was not a promise, it was a budget, and it was already nearly spent on an idle box. The fourteen guards ask for 30
seconds now; the click's own 8 s is not touched here (that is w8's round 16018).

The assertion still bites: with the app's own `playerDock.classList.toggle("is-mini", on)` changed to `false` in both places it
appears, `round3557w4-mini-single-slider.browser.cjs` goes red on its own mini wait, and with the bundle put back it passes.
Measured green alone (16.5 s) and in three at once (3 of 3 PASS).
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the dock-mini budget')
print('base ' + git('rev-parse', 'HEAD'))
# The list is read from the tree, not from what this run happened to change: a prep runs twice on a landing (once before, once
# by the lander) and the second run finds the timeouts already widened, so a list built from that run alone would be three
# entries and the lander would refuse the fourteen it was not told about.
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16053.py']))
print('files ' + ' '.join(plan))

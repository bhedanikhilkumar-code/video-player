#!/usr/bin/env python3
"""Round 15511 (w12): the two-timers guard waits for the sleep end it set instead of racing its own setup."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/t10714/round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs')
want = src.read_text(encoding='utf-8')
G = root / 'tests/round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs'
if G.read_text(encoding='utf-8') != want:
    G.write_text(want, encoding='utf-8')
    print('prep: the two-timers guard waits for its own end')
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The two-timers guard was racing its own nine seconds'
SEC = """
## The two-timers guard was racing its own nine seconds

`round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs` came back red on the tip (8aca3d205) on "the sleep timer is
counting before anything ends", with the sleep label already reading "Sleep timer finished - paused. Press Play to continue."
The app was right and the guard was early: the sleep end was written as `now + 9 s` before the reload, and the reload, the fake
player, the load and the wait for the first command take longer than that on this box, so the timer fired on an empty page
before the guard had anything playing.

The end is 30 s out now and the guard polls for the sentence instead of sleeping eight seconds, so the setup fits inside the
window on a slow box. The countdown still comes due first - three seconds after the state change, well inside the window - so
the order this guard exists to pin is unchanged. Measured after: green in 45 s, the second video plays and the sleep timer then
pauses it and says so.

Same shape as round10773 one round earlier, and worth saying plainly: two guards in this family wrote their deadline before
their own setup and measured the box's boot instead of the app.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the race')
print('base ' + git('rev-parse', 'HEAD'))
print('files tests/round10714-the-countdown-and-the-sleep-timer-in-order.browser.cjs docs/guard-health.md scripts/prep-15511.py')

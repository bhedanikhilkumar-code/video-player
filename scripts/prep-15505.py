#!/usr/bin/env python3
"""Round 15505 (w12): the sleep-timer guard waits for the end it set instead of racing its own setup."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/t10773/round10773-the-timers-end-is-said-on-screen.browser.cjs')
want = src.read_text(encoding='utf-8')
G = root / 'tests/round10773-the-timers-end-is-said-on-screen.browser.cjs'
if G.read_text(encoding='utf-8') != want:
    G.write_text(want, encoding='utf-8')
    print('prep: the sleep-timer guard arms a window it can reach')
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## The sleep-timer guard was racing its own eight seconds'
SEC = """
## The sleep-timer guard was racing its own eight seconds

`round10773-the-timers-end-is-said-on-screen.browser.cjs` came back red twice on the tip (8aca3d205), both times on "the timer
ends and the video pauses". It was the guard, not the app: the end was written before the boot as `now + 8 s`, and the boot
and the file pick can take longer than that on this box. Measured with a probe: the end is still set and the pill is showing
after the boot, and by the time the video is playing the end is gone and the note says "Sleep timer finished." - the timer had
already fired with nothing playing, so the video the guard then played had no timer waiting for it.

Arming it from inside the page is not a door either: the app's storage listener adopts an end from another tab on purpose and
never fires it (the tab that armed it does that), which the probe showed by arming one and watching the pill sit there.

So the guard keeps the only door there is - the saved end read at boot - and widens the window past its own setup: 35 s for
the half with a video playing, polled for rather than slept through, and 14 s for the half with nothing playing, also polled.
Measured after: green, 57 s, both sentences as the app writes them - "Sleep timer finished - paused. Press Play to continue."
with a video playing, and "Sleep timer finished." with nothing playing.

The lesson is the one this lane keeps meeting: a guard that writes a deadline before it does its own setup is measuring how
fast the box booted.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the race')
print('base ' + git('rev-parse', 'HEAD'))
print('files tests/round10773-the-timers-end-is-said-on-screen.browser.cjs docs/guard-health.md scripts/prep-15505.py')

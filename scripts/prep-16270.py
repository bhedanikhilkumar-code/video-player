#!/usr/bin/env python3
"""Round 16270 (w12): round13233 stops waiting for a navigation nothing schedules."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

G = root / 'tests/round13233-the-paused-clock-waits-three-minutes.browser.cjs'
s = G.read_text(encoding='utf8')
OLD = "p.locator('#playBtn').click()"
NEW = ("p.locator('#playBtn').click({ noWaitAfter: true })")
if OLD in s:
    s = s.replace(OLD, NEW)
    s = s.replace("  const shown = () =>", "  // Round 16270 (w12): the play button schedules no navigation - measured, a click on it logged no navigation request and no\n"
                                        "  // frame navigation, and still spent 7.5 s in Playwright's post-click wait for one, which is the 8 s timeout w19\n"
                                        "  // met on a slower box. The wait is off; the state this guard reads is asserted below either way.\n"
                                        "  const shown = () =>", 1)
    G.write_text(s, encoding='utf8')
    print('prep: 13233 stops waiting for a navigation')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## A click that waits for a navigation nothing schedules'
SEC = """
## A click that waits for a navigation nothing schedules

`round13233-the-paused-clock-waits-three-minutes` came back red on a quiet box with a shape none of the earlier click rows
had: the click landed - `locator resolved to <button id=playBtn> Pause`, `click action done` - and then the guard died on
`waiting for scheduled navigations to finish` after eight seconds. Not a dead control, and not the click's own timeout.

Measured on this box: the click took **7509 ms** while logging no navigation request and no frame navigation at all. The
button is `<button type="button" id="playBtn">`, it submits no form, and the app navigates nowhere when it is pressed - so
Playwright was waiting for a navigation that nothing schedules, and the 8 s ceiling is simply how long that wait lasts on a
box slower than this one.

Both presses take the wait off now (`click({ noWaitAfter: true })`): the first click drops to 4117 ms and the guard passes.
The guard still measures what it was written for - with the app's three-minute gate changed to fire at once
(`if (Date.now() - pclkSince >= 180000)` -> `>= 0`, one occurrence) it fails on "the clock is on screen nine seconds into a
pause, where the chip promises three minutes".

This is a different family from round 16018's click wait: that one is the click's own actionability and timeout, and this
one is the post-click navigation wait. A guard that presses a button which navigates nowhere does not need it, and a box
that is slow enough makes it fatal.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the navigation-wait row')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md',
                           'tests/round13233-the-paused-clock-waits-three-minutes.browser.cjs',
                           'scripts/prep-16270.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
# The module is built here, in the tree the lander re-applies the round to, so its declared base hashes are the ones the
# lander will check against. Built outside (in a worktree of my own), a fleet landing between the two made every attempt
# abort on "the patch was written against a different rounds/NUMBERS.md".
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16270.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16270.py')

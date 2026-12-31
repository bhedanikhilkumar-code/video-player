#!/usr/bin/env python3
"""Round 15457 (w12): a run stopped by a signal closes its browser, says so, and is not judged."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/harness-sigterm')
for rel in ['tests/round538-harness.cjs', 'scripts/run-under-subreaper.py', 'tests/round15453-harness-closes-on-sigterm.test.cjs']:
    want = (src / Path(rel).name).read_text(encoding='utf-8')
    dst = root / rel
    if not dst.exists() or dst.read_text(encoding='utf-8') != want:
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(want, encoding='utf-8')
        print('prep: wrote ' + rel)
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## A run stopped by a signal now closes its browser'
SEC = """
## A run stopped by a signal now closes its browser

A sweep that times out a slow guard kills it with SIGTERM, and this suite answered that with a lie and a pile. Measured on
this box before the fix: `timeout -s TERM 18` on a guard still booting left 8 more zombies than it found, every one
reparented to PID 1, which never reaps - and the stopped run printed `HARNESS-FAIL ... page.evaluate: Target page, context
or browser has been closed`, which reads like the app failed to boot when nothing had failed at all.

Three places had to change, because the signal never reached the run that owns the browser:

- `scripts/run-under-subreaper.py` sat between the sweep and the run and died on the default action, leaving its child under
  PID 1. It forwards SIGTERM and SIGINT to the child now.
- the harness's subreaper block used `spawnSync`, so the process that received the signal was blocked and could not forward
  anything. The child is spawned instead, the signal is forwarded to it, and its code and signal are still what this process
  exits with.
- the harness closes its browser on SIGTERM/SIGINT, prints one line saying so, and exits 143/130. A run stopped that way is
  not judged: the closed-target error that follows is the close, not the app, so it is not reported as HARNESS-FAIL.

After: the same 18 s kill adds 0 zombies and prints "stopping the run and closing its browser" and "not judged - the run was
stopped by a signal". The guard `tests/round15453-harness-closes-on-sigterm.test.cjs` measures all three - the two lines, no
HARNESS-FAIL, and a zombie count that does not grow - and it fails on the tree without the fix (measured: rc=1, 8 added).
Three guards ran green with the change in place: round13744 (6), round10059 (1), round13809 (6).

A SIGKILL cannot be caught and is not covered: `timeout -s KILL` still leaves its children to PID 1. That is the sweep's
choice of signal, not this file's.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the signal section')
print('base ' + git('rev-parse', 'HEAD'))
print('files tests/round538-harness.cjs scripts/run-under-subreaper.py tests/round15453-harness-closes-on-sigterm.test.cjs docs/guard-health.md scripts/prep-15457.py')

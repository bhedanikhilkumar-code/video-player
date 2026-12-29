#!/usr/bin/env python3
"""Round 15538 (w12): a run killed with SIGKILL stops instead of leaving its browser driving on."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
src = Path('/downloads/t15530')
for rel, name in [('scripts/run-under-subreaper.py', 'run-under-subreaper.py'),
                  ('tests/round15530-a-killed-run-leaves-no-browser.test.cjs', 'round15530-a-killed-run-leaves-no-browser.test.cjs')]:
    want = (src / name).read_text(encoding='utf-8')
    dst = root / rel
    if not dst.exists() or dst.read_text(encoding='utf-8') != want:
        dst.parent.mkdir(parents=True, exist_ok=True)
        dst.write_text(want, encoding='utf-8')
        print('prep: wrote ' + rel)
NOTE = root / 'docs/guard-health.md'
t = NOTE.read_text(encoding='utf-8')
HEAD = '## A run killed with SIGKILL kept its browser running'
SEC = """
## A run killed with SIGKILL kept its browser running

The pile of zombies the fleet keeps counting is not made by runs that forget to close a browser. It is made by runs that are
killed and carry on. Measured on this box: `kill -9` on a guard's node process killed the process watching the run and nothing
else - 20 chrome processes, 4 crashpad handlers and the subreaper wrapper were still alive 72 seconds later, still driving a
browser nobody was reading. When that tree finally exits its children land on PID 1, which never reaps them, and the next
sweep pays for it.

The wrapper sits between the sweep and the run, so it is the one place that can notice: it asks the kernel to tell it when its
parent dies (`PR_SET_PDEATHSIG`), and the SIGTERM handler it already has (round15457) forwards that to the run, which closes its
browser and exits 143. Measured after: the same `kill -9` leaves no chrome at all eight seconds later, and the box's zombie
count does not grow.

The guard `round15530-a-killed-run-leaves-no-browser.test.cjs` starts a real guard, waits for its browser to be up and stay up
three seconds, kills the node process outright and watches `/proc` until no chrome is left. Red-first: on the tree without the
fix the same guard fails - the browser stays up for the whole 25 seconds it watches.

What is still not coverable: a zombie whose parent is PID 1 cannot be reaped by anything in this repo. Prevention is the only
lever, which is what this round is.
"""
if HEAD not in t:
    NOTE.write_text(t.rstrip('\n') + '\n' + SEC, encoding='utf-8')
    print('prep: the register carries the killed run')
print('base ' + git('rev-parse', 'HEAD'))
print('files scripts/run-under-subreaper.py tests/round15530-a-killed-run-leaves-no-browser.test.cjs docs/guard-health.md scripts/prep-15538.py')

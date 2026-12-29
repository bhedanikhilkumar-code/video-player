#!/usr/bin/env python3
"""Round 16348 (w12): round16278 seeds the day the app reads, not the UTC day."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
import shutil
_self = root / 'scripts' / 'prep-16348.py'
if not _self.exists():
    _self.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy('/tmp/prep-16348.py', str(_self))
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()

TARGETS = ['tests/round16271-todays-list-ticks-off-a-held-row.browser.cjs',
           'tests/round16278-todays-list-ticks-off-a-held-row.browser.cjs']
for rel in TARGETS:
    G = root / rel
    s = G.read_text(encoding='utf8')
    OLD = "  return { d: new Date().toISOString().slice(0, 10), v: ["
    NEW = ("  // Round 16348 (w12): the day this seeds has to be the day the app compares, and the app builds that from the local\n"
           "  // clock (getFullYear/getMonth/getDate). toISOString is UTC: after midnight in Asia/Kolkata it names yesterday, the\n"
           "  // app starts a fresh list, and these guards read red at 01:30 while they were green the same afternoon.\n"
           "  const d0 = new Date();\n"
           "  const dk = d0.getFullYear() + '-' + ('0' + (d0.getMonth() + 1)).slice(-2) + '-' + ('0' + d0.getDate()).slice(-2);\n"
           "  return { d: dk, v: [")
    if OLD in s:
        G.write_text(s.replace(OLD, NEW), encoding='utf8')
        print('prep: ' + rel + ' seeds the local day')

NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Guards that are green in the afternoon and red after midnight'
SEC = """
## Guards that are green in the afternoon and red after midnight

`round16271-todays-list-ticks-off-a-held-row` and `round16278-todays-list-ticks-off-a-held-row` both seed today's list with `new Date().toISOString().slice(0, 10)` - the UTC
date - and the app builds the day it compares with `getFullYear`, `getMonth` and `getDate`, the local clock. At 01:30 in
Asia/Kolkata those are different days: the app starts a fresh list, the card reads "Nothing on today's list yet.", and the
guard fails on its own premise -

```
(390) the list shows its three videos: {"prog":"Nothing on today's list yet.","rows":0,"doneRows":0,"playRows":0}
```

The same guards passed the same afternoon, when UTC and local were both the 29th. Both seed the local day now, and 16278
passes at 01:34 - the run went on to its second pointer pass and was stopped by the call's own timeout, not by an assertion.

This is the shape the register cares about most: the guard was not red because the app was wrong, and it was not green
because the app was right - it was reporting the clock of the machine it ran on. A day-precise seed has to come from the
same clock the app reads, or the guard is only true for part of the day.

Two more from the same batch, for the next pass: `round16284-a-held-history-match-is-counted` did not finish in 55 s (no
verdict), and `round16285`, `round16286` and `round16283` are green on the tip.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the midnight row')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md'] + TARGETS + ['scripts/prep-16348.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16348.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16348.py')

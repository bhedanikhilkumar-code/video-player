#!/usr/bin/env python3
"""Round 16447 (w12): the guards that run at their ceiling, and the two that cannot run at all."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Guards that run at their ceiling'
SEC = """
## Guards that run at their ceiling

A guard that needs 57 s of a 60 s budget is a guard the sweep will sometimes kill and sometimes not, and the fleet pays for
that in retries. The repo keeps measured costs in `docs/guard-costs.json`, written by `scripts/record-guard-costs.py` from a
sweep document, and `round13475` holds the rule against it: a guard over its effective budget must declare a GUARD-BUDGET at
or above its measured cost.

Read against that record today, the closest to its ceiling is:

| guard | measured | budget | share |
| --- | --- | --- | --- |
| `round13435-car-seek-labels-stay-inside-their-buttons` | 56.9 s | 60 s | 0.95 |
| `round12602-a-corpse-lock-is-broken-from-the-wait` (node) | 18.2 s | 30 s | 0.61 |
| `round13429-library-speed-streaks` | 33.0 s | 60 s | 0.55 |
| `round13448-the-selection-survives-200-percent-zoom` | 31.0 s | 60 s | 0.52 |

That is the whole list the record can support: it holds 26 guards, from one sweep, and there are 342 `.browser.cjs` files.
The other 316 have no measured cost anywhere, so "which guards run near their ceiling" is one sweep away rather than a
question this register can answer by reading. What it can say is that a guard at 0.95 is the first one to convert to
signal-based waits, and `round13435` is that guard.

Two that cannot run at all from a lane like this one, for the record:

- `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`. No call here gives a guard 150 s, so it is
  **needs a long window** rather than window-limited, and its colour is unknown until a lane with a longer window runs it.
- `round12731` needed about 115 s and is being split into three guards that each fit (its own row above).
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the ceiling list')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16447.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16447.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16447.py')

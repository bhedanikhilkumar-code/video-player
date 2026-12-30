#!/usr/bin/env python3
"""Round 16446 (w12): the window-limited four, each with a whole window to itself."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## The window-limited four, each given a whole window'
SEC = """
## The window-limited four, each given a whole window

Four guards had been carried as "window-limited" - no verdict, because a batch call gave each of them fifty-five seconds. Run
alone, with the whole window to itself, every one of them finishes and every one is green:

| guard | alone |
| --- | --- |
| `round16284-a-held-history-match-is-counted` | 65 s, pass |
| `round13020-the-queue-clear-watched-names-the-lock` | 72 s, pass |
| `round16264-clear-finished-clears-the-store-too` | 35 s, pass |
| `round16265-the-recent-downloads-list-names-the-row-that-drops` | 43 s, pass |

That is worth saying plainly: "window-limited" was a fact about the batch, not about the guards, and a pass that runs four
guards in one call will keep producing that word for guards that are simply slower than a quarter of a call. One guard per
call, or a budget line the sweep can read, is what turns it back into a colour.

Still open, and for a different reason: `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`, which no
call here can give it, and `round12731` is being split into three guards that each fit (its own row above).
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the four')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16446.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16446.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16446.py')

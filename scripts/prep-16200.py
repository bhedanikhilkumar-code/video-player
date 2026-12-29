#!/usr/bin/env python3
"""Round 16200 (w12): the open row closed - round9180 has two write-through paths."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## The open row closed: round9180 has two write-through paths'
SEC = """
## The open row closed: round9180 has two write-through paths

The row left open above said round9180 stayed green under two mutations in the file it names, and that the guard was
either blind or reading a second writer. It was reading a second writer, and the worker has two of them: the branch that
serves an app script or a language pack (`if (APP_SCRIPT.test(url.pathname) || LANG_PACK.test(url.pathname))`) writes the
pack through, and the generic shell branch below it (`if (!shell) return;` ... `await c.put(key, copy)`) writes the same
request through as well. A mutation in either one leaves the other doing the work.

Measured on the tip, one at a time, occurrence counts printed first:

| mutation in `sw.js` | count | colour |
| --- | --- | --- |
| `LANG_PACK` removed from the script-or-pack branch only | 1 | green - the generic shell branch cached the pack |
| an early return for a language pack in the generic shell branch only | 1 | green - the script-or-pack branch cached it |
| the generic shell branch disabled entirely (`return;` before it) | 1 | red |
| the whole fetch handler disabled (`return;` at its top) | 1 | red |
| both write-through paths broken at once | 1 each | red, and the guard printed an empty cache list: "the pack that was fetched is saved by the shell" |

So round9180 is live, and the two greens before it were measurements of the worker's redundancy rather than of the guard.
The rule this row adds to the register: when two paths write the same cache, a mutation in one of them measures the other
path. Break every path that can do the writing - or the whole handler - before calling a guard blind, and say in the row
which paths were broken.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register closes the open row')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16200.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))

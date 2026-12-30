#!/usr/bin/env python3
"""Round 16184 (w12): the cache guards, measured by breaking the worker."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## The cache guards, measured by breaking the worker'
SEC = """
## The cache guards, measured by breaking the worker

The guards whose subject is a cache or a file count rather than a sentence need a different instrument from the one the
service-worker family used: there is no sentence to change, so the worker itself is broken and the guard is asked whether
it notices. Each mutation's occurrence count was printed first, and the tree was restored between runs.

| guard | mutation in `sw.js` | count | colour |
| --- | --- | --- | --- |
| round11304 the shell keeps only the scripts it names | the prune of app scripts the page no longer names is disabled (`if (APP_SCRIPT.test(p) && namedScripts.indexOf(p) < 0)` gains a `false &&`) | 1 | red (the old bundle stayed in the shell) |
| round12445 three updates leave one bundle in the shell | the same prune, disabled | 1 | red (the shell listed the old bundle as well) |
| round13169 the offline copy is the last whole build | the same prune, disabled | 1 | red (6 !== 5) |
| round10101 the reload swaps the bundle and drops the old cache | the delete of the previous `vp-shell-*` cache is disabled | 1 | red (the old cache was still there) |

Four guards, four reds. One is open: **round9180 the offline shell serves the language pack** stayed green under two
mutations that should have stopped the pack from being saved - first removing `LANG_PACK` from the shell decision in the
fetch handler, then returning early for a language pack before anything is cached - and its own log kept reporting the
pack "saved in the shell cache". So the cache entry it reads is not written by the path those mutations broke; the next
pass has to find where the pack is actually stored (the page's own code, or a worker path neither mutation reached) before
this guard gets a verdict. A guard left green by two mutations in the file it names is either blind or measuring a second
writer, and the row stays open until the two are told apart.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the cache-guard pass')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16184.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))

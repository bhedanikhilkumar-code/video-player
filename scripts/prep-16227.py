#!/usr/bin/env python3
"""Round 16227 (w12): three more guards, measured against a broken app."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Three more guards, each asked with the app broken under it'
SEC = """
## Three more guards, each asked with the app broken under it

The rows left after the cache pass, closed the same way: break the thing the guard is about, print the mutation's
occurrence count, and read the colour.

| guard | mutation | count | colour |
| --- | --- | --- | --- |
| round11795 a stable bundle name still updates | in `sw.js`, the fallback to the saved copy fires at once instead of after 4000 ms, so a script request is answered from the cache before the network can answer | 1 | red - "the answer is the bundle the network has now, not the saved copy the cache held" |
| round12410 a saved copy survives an update | in `app-1`, `indexedDB.deleteDatabase("vp-offline-media432.v1")` runs at boot, so the shelf cannot keep what it saved | 1 | red - the guard waits for the saved copy's open button and times out, because nothing was saved |
| round13147 a build that renamed only app-4 is an update | in `index.html`, `appScripts13147` keeps only the first name (`names.slice(0, 1)`), so the build is decided by app-1 alone | 1 | red - the chip said "You have the latest version." where the guard expects "A new version is ready - reload the page to use it." |

All three notice the app broken under them, so none of them can pass while lying. round11795's mutation is the exact
promise its round wrote down - network first, the saved copy only as a fallback - and round13147's is the whole point of
its round: a build that renames only app-4 is still a build.

One row of housekeeping, not a defect: round12410 needs a real webm clip at `/tmp/clip.webm`, and it says so in its own
words ("this guard needs a real webm clip at /tmp/clip.webm, and nothing in this repository creates one. Make it with: sh
scripts/make-clip.sh") instead of dying on ENOENT. A sweep on a fresh box still has to run that script first; the message
is the honest half, and round 16222 is what the other half looks like when a guard makes its own fixture.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the three rows')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16227.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))

#!/usr/bin/env python3
"""Round 16369 (w12): changed-guards pass, the second batch."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Changed-guards pass, second batch: eight green and four windows'
SEC = """
## Changed-guards pass, second batch: eight green and four windows

The pass continues down the recency list, each guard alone on the tip. Eight more green:
`round16285-clear-history-clears-what-the-list-never-drew`, `round16286-two-surfaces-the-card-points-at-have-a-name`,
`round16283-whats-new-rows-name-the-control-they-open`, `round16280-the-restore-toast-names-the-four-lists`,
`round16277-a-note-time-past-the-end-says-so`, `round16275-a-saved-search-listed-twice-is-counted-once`,
`round16268-every-control-has-a-name-and-readable-contrast`, `round16266-a-full-recent-list-rides-the-backup`.

Two in this batch were red and are repaired in round 16348: `round16271` and `round16278`, the today's-list guards that
seeded the UTC day where the app reads the local one. That row is its own section above.

Four carry no verdict here, and the reason is the window rather than the guard:

- `round16284-a-held-history-match-is-counted` did not finish in 55 s.
- `round13020-the-queue-clear-watched-names-the-lock` did not finish in 55 s.
- `round16199-the-queue-share-names-the-queue` declares `GUARD-BUDGET: 150 s`.
- `round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file` declares no budget and did not finish in 110 s.

The last one is the row round 13053 paid for: a guard with no budget line cannot be scheduled by a sweep and cannot be
judged by the next person. It needs a measured budget before it is run again, and until then its colour is unknown rather
than green.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the second batch')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16369.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16369.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16369.py')

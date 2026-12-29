#!/usr/bin/env python3
"""Round 16290 (w12): changed-guards pass, the newest nine."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## Changed-guards pass: the newest nine, each run alone'
SEC = """
## Changed-guards pass: the newest nine, each run alone

Two hundred and eighty-two `.browser.cjs` files have changed since round 15147's pass, so this is a pass in batches,
newest first, each guard run alone on the tip. Nine green:

`round12840-a-control-stays-inside-its-container`, `round10768-the-answer-to-the-tap-takes-the-line`,
`round16177-the-lock-screen-keeps-the-song-after-a-resume`, `round16223-the-harness-can-boot-a-real-first-boot`,
`round16219-the-pinned-row-is-named-not-called-unwatched`, `round16220-the-queue-hint-names-the-file-limit-in-every-language`,
`round16215-the-save-link-sentence-names-the-file-limit`, `round12663-each-half-of-the-gesture-pad-sits-on-the-side-it-names`,
`round16195-the-clear-note-does-not-call-a-queue-with-a-running-row-cleared`.

Two that a single call cannot judge, and what they say about themselves:

- `round16199-the-queue-share-names-the-queue` carries `// GUARD-BUDGET: 150 s - two boots (English then Hindi), one width
  each at 320 px`. Its budget is honest and longer than one call here allows; the next pass runs it in a detached window
  rather than calling it red.
- `round12731-lane13-the-not-media-line-does-not-invent-a-replaced-file` carries **no** budget line and did not finish in
  110 s. That is the row round 13053 already paid for: a guard with no budget line is one the sweep cannot schedule and the
  next person cannot judge. It needs a measured budget before it is run again.

Nothing here is a verdict on those two: a call that was stopped by its own timeout says nothing about the guard.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the pass')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16290.py']))
base = git('rev-parse', 'HEAD')
print('base ' + base)
print('files ' + ' '.join(plan))
subprocess.check_call(['python3', 'scripts/mkpatch.py', 'scripts/patch-module-16290.py', base] + plan, cwd=root)
print('patch scripts/patch-module-16290.py')

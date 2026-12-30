#!/usr/bin/env python3
"""Round 16166 (w12): the service-worker family, measured one guard at a time."""
import subprocess, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.').resolve()
def git(*a):
    return subprocess.check_output(['git', *a], cwd=root, text=True).strip()
NOTE = root / 'docs/guard-health.md'
d = NOTE.read_text(encoding='utf8')
HEAD = '## The service-worker family is not blind: eight guards, eight mutations'
SEC = """
## The service-worker family is not blind: eight guards, eight mutations

Asked of the guards that register a service worker and name a bundle: which of them would stay green if the app stopped
keeping its promise? Each was measured alone, on the tip, with the mutation's occurrence count printed before the colour
was read - the rule the section above this one paid for.

| guard | sentence it reads | mutated file | count | colour |
| --- | --- | --- | --- | --- |
| round11604 an update that did not touch the worker is still an update | "You have the latest version." | app-1 | 7 | red |
| round12528 an open page is told a new build is ready | "A new version is ready" | index.html | 1 | red (the note never appeared) |
| round12986 the repair control is where the sentence names it | "Offline copy ready" | app-1 | 4 | red |
| round12970 the offline copy is ready only when it is | "Offline copy ready" | app-1 | 4 | red |
| round13014 one action one name | "Offline copy ready" | app-1 | 4 | red |
| round13053 a slow repair is not a broken one | "Offline repair finished" | app-1 | 2 | red |
| round14772 a reload that came back on the old build says so | "still on the old version" | index.html | 1 | red |
| round10102 a saved offline copy plays without the network | "saved offline copies can play without internet" | app-1 | 1 | red |

Eight guards, eight reds, so this family has no guard that passes while blind - the question the audit was opened with.
Two of them took a second measurement to answer honestly. round12528 stayed green under the app-1 mutation because the
sentence it waits for is passed by the document, not by a bundle. round10102 stayed green twice because the first two
mutations tagged the phrase instead of breaking it: `MUTBAN saved offline copies can play without internet` still matches
`/saved offline copies can play without internet/`, and a mutation that leaves the matched text intact measures nothing.
round14772 could not run at all until its tree default was repaired (round 16154), and round13053 needs about 105 s alone
(round 16157 gave it a budget line).

What this does not cover: the guards in the same family whose subject is a cache or a file count rather than a sentence -
round10101, 11304, 11604's sibling checks, 11795, 12410, 12445, 13147, 13169, 9180 - were not mutated here. A guard that
counts what the shell holds needs its own instrument, and the next pass starts from that list.
"""
if HEAD not in d:
    NOTE.write_text(d.rstrip('\n') + '\n' + SEC, encoding='utf8')
    print('prep: the register carries the family verdict')
dirty = [f for f in git('diff', '--name-only', 'HEAD').splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16166.py']))
print('base ' + git('rev-parse', 'HEAD'))
print('files ' + ' '.join(plan))

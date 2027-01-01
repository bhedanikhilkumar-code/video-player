#!/usr/bin/env python3
"""Round 16524 (w12): round16510 declares the budget it measures, and thirteen more guards go into the record."""
import io
import json
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round16510-the-compare-panel-names-the-playlists-that-exist.browser.cjs')

BUDGET = ('// GUARD-BUDGET: 110 s - measured 103 s alone on 2026-12-30 (two boots, one compare press, the panel read). It\n'
          '// declared nothing before this, so a sweep gave it the 60 s kind default and killed it mid-run at 60.1 s.\n')

src = io.open(GUARD, encoding='utf-8').read()
if 'GUARD-BUDGET' not in src:
    io.open(GUARD, 'w', encoding='utf-8').write(BUDGET + src)

SWEEP = {'recorded_at': '2026-12-30T08:36+05:30', 'source': 'w12 alone-on-the-box batch: 13 of the 14 newest browser guards not in the record (round16505 fails on a fixture nobody writes and is not recorded), one at a time; round16510 re-measured alone with a longer window', 'browser': [{'guard': 'tests/round16511-copy-undo-forgets-the-copy.browser.cjs', 'seconds': 80.7, 'ok': True}, {'guard': 'tests/round16510-the-compare-panel-names-the-playlists-that-exist.browser.cjs', 'seconds': 103.0, 'ok': True}, {'guard': 'tests/round16500-a-copied-error-names-the-link-that-failed.browser.cjs', 'seconds': 86.3, 'ok': True}, {'guard': 'tests/round16502-a-broken-row-has-no-live-chips.browser.cjs', 'seconds': 25.8, 'ok': True}, {'guard': 'tests/round16495-the-more-entries-button-keeps-focus.browser.cjs', 'seconds': 54.8, 'ok': True}, {'guard': 'tests/round16494-the-remove-all-confirm-names-the-bytes-that-exist.browser.cjs', 'seconds': 28.9, 'ok': True}, {'guard': 'tests/round16475-a-watch-later-row-removed-in-one-tab-stays-removed.browser.cjs', 'seconds': 23.5, 'ok': True}, {'guard': 'tests/round16466-the-frame-save-says-what-it-did.browser.cjs', 'seconds': 30.8, 'ok': True}, {'guard': 'tests/round16469-a-text-file-export-that-the-browser-swallowed-says-so.browser.cjs', 'seconds': 23.4, 'ok': True}, {'guard': 'tests/round16471-the-double-chip-says-when-the-loop-is-at-the-end.browser.cjs', 'seconds': 25.0, 'ok': True}, {'guard': 'tests/round16461-the-welcome-tour-says-its-step.browser.cjs', 'seconds': 72.7, 'ok': True}, {'guard': 'tests/round16463-the-sound-export-says-what-it-did.browser.cjs', 'seconds': 16.1, 'ok': True}, {'guard': 'tests/round16454-the-broken-copies-chip-asks-first.browser.cjs', 'seconds': 35.0, 'ok': True}]}

sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## A guard that never declared a budget, and thirteen that did

The batch measured the newest guards that were not in the record. Thirteen went in; one did not, and both halves are worth
reading.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16510-the-compare-panel-names-the-playlists-that-exist` | 103.0 s | 110 s (declared now) | 0.94 |
| `round16500-a-copied-error-names-the-link-that-failed` | 86.3 s | 110 s | 0.78 |
| `round16454-the-broken-copies-chip-asks-first` | 35.0 s | 60 s | 0.58 |
| `round16466-the-frame-save-says-what-it-did` | 30.8 s | 60 s | 0.51 |
| `round16461-the-welcome-tour-says-its-step` | 72.7 s | 150 s | 0.48 |
| `round16494-the-remove-all-confirm-names-the-bytes-that-exist` | 28.9 s | 60 s | 0.48 |
| `round16495-the-more-entries-button-keeps-focus` | 54.8 s | 120 s | 0.46 |
| `round16502-a-broken-row-has-no-live-chips` | 25.8 s | 60 s | 0.43 |
| `round16471-the-double-chip-says-when-the-loop-is-at-the-end` | 25.0 s | 60 s | 0.42 |
| `round16511-copy-undo-forgets-the-copy` | 80.7 s | 200 s | 0.40 |
| `round16475-a-watch-later-row-removed-in-one-tab-stays-removed` | 23.5 s | 60 s | 0.39 |
| `round16469-a-text-file-export-that-the-browser-swallowed-says-so` | 23.4 s | 60 s | 0.39 |
| `round16463-the-sound-export-says-what-it-did` | 16.1 s | 60 s | 0.27 |

`round16510-the-compare-panel-names-the-playlists-that-exist` declared nothing, so a sweep gave it the 60 s kind default and
killed it at 60.1 s - `rc=124`, a guard that looks like it cannot finish. Alone with a longer window it passes in 103 s. That
is not a slow guard, it is a guard that was never schedulable: the same shape as round13053, which declared 30 s for a run
that needs 180 s. It declares 110 s now, and the record reads 103 s against that.

`round16505-the-save-chip-at-the-cap-says-why` is red on a clean tree in 11.6 s: `ENOENT: no such file or directory, stat
'/tmp/rs3/aa.mp4'`. Nothing in the repository writes that file - it is the round12410 class, a guard that needs a fixture
nobody makes - so it has no colour at all on a fresh box, and it is deliberately not in the record: a cost of 11.6 s would
record a failure as a measurement. Giving it its own fixture, the way round16222 did for round8751, is the next round.

Thirteen of the fourteen measured are green and none is over 0.8 of its budget: the closest is
`round16500-a-copied-error-names-the-link-that-failed` at 86.3 s of 110 s (0.78).
"""

reg = io.open(REG, encoding='utf-8').read()
if '## A guard that never declared a budget' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16524.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16524.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows_now = costs['guards']
declared = sum(1 for g in rows_now if g.get('declared_seconds') is not None)
over = [g['guard'] for g in rows_now if g['seconds'] > g['budget_seconds']]
g16510 = [g for g in rows_now if '16510' in g['guard']]
backreg = io.open(REG, encoding='utf-8').read()
backg = io.open(GUARD, encoding='utf-8').read()
checks = [
    ('GUARD-BUDGET: 110 s' in backg, 'round16510 declares its budget'),
    (len(rows_now) == 64, 'the record holds 64 rows (%d)' % len(rows_now)),
    (g16510 and g16510[0]['budget_seconds'] == 110.0, 'the record measures 16510 against 110 s'),
    (not [g for g in rows_now if '16505' in g['guard']], 'the guard that cannot run is not recorded as a cost'),
    (not over, 'nothing is over the budget it is measured against'),
    ('## A guard that never declared a budget' in backreg, 'the register carries the batch'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d declared, %d over' % (len(checks), len(checks), len(rows_now), declared, len(over)))

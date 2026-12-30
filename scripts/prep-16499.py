#!/usr/bin/env python3
"""Round 16499 (w12): fourteen more guards measured alone, and what a measurement taken on a busy box is worth."""
import io
import json
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

SWEEP = {'recorded_at': '2026-12-30T07:36+05:30', 'source': 'w12 alone-on-the-box batch: the 14 newest browser guards not in the record, one at a time, each killed at its own declared budget', 'browser': [{'guard': 'tests/round16392-a-moments-link-that-could-not-be-copied-says-so.browser.cjs', 'seconds': 33.5, 'ok': True}, {'guard': 'tests/round16493-the-continue-watching-export-that-was-swallowed-says-so.browser.cjs', 'seconds': 23.6, 'ok': True}, {'guard': 'tests/round16473-the-armed-clear-chip-keeps-focus.browser.cjs', 'seconds': 51.4, 'ok': True}, {'guard': 'tests/round16486-the-import-line-names-the-saved-sessions.browser.cjs', 'seconds': 40.7, 'ok': True}, {'guard': 'tests/round16491-a-retry-chip-that-does-nothing.browser.cjs', 'seconds': 85.9, 'ok': True}, {'guard': 'tests/round16490-the-moments-export-that-was-swallowed-says-so.browser.cjs', 'seconds': 23.7, 'ok': True}, {'guard': 'tests/round16489-the-note-to-moments-press-names-what-it-skipped.browser.cjs', 'seconds': 29.8, 'ok': True}, {'guard': 'tests/round16488-the-vtt-save-says-what-it-did.browser.cjs', 'seconds': 20.2, 'ok': True}, {'guard': 'tests/round16480-alt-z-drives-the-import-undo-chip.browser.cjs', 'seconds': 17.9, 'ok': True}, {'guard': 'tests/round16485-a-history-row-removed-in-one-tab-stays-removed.browser.cjs', 'seconds': 23.2, 'ok': True}, {'guard': 'tests/round16477-the-download-list-export-that-was-swallowed-says-so.browser.cjs', 'seconds': 24.5, 'ok': True}, {'guard': 'tests/round16472-a-bundle-restores-one-file-per-transaction.browser.cjs', 'seconds': 31.5, 'ok': True}, {'guard': 'tests/round16478-the-frame-save-says-what-it-did.browser.cjs', 'seconds': 30.9, 'ok': True}, {'guard': 'tests/round16479-the-language-card-lets-the-page-through.browser.cjs', 'seconds': 7.8, 'ok': True}]}

sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## Fourteen more measured alone, and the box the first measurement ran on

The record held 37 of the 6,860 `.browser.cjs` files, so fourteen more were measured: the newest guards not in it, one at a
time, each killed at the budget its own first line declares. All fourteen are green, and none is over 0.8 of its budget.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16491-a-retry-chip-that-does-nothing` | 85.9 s | 110 s | 0.78 |
| `round16486-the-import-line-names-the-saved-sessions` | 40.7 s | 60 s | 0.68 |
| `round16392-a-moments-link-that-could-not-be-copied-says-so` | 33.5 s | 60 s | 0.56 |
| `round16472-a-bundle-restores-one-file-per-transaction` | 31.5 s | 60 s | 0.53 |
| `round16478-the-frame-save-says-what-it-did` | 30.9 s | 60 s | 0.52 |
| `round16473-the-armed-clear-chip-keeps-focus` | 51.4 s | 120 s | 0.43 |
| `round16477-the-download-list-export-that-was-swallowed-says-so` | 24.5 s | 60 s | 0.41 |
| `round16490-the-moments-export-that-was-swallowed-says-so` | 23.7 s | 60 s | 0.39 |
| `round16493-the-continue-watching-export-that-was-swallowed-says-so` | 23.6 s | 60 s | 0.39 |
| `round16485-a-history-row-removed-in-one-tab-stays-removed` | 23.2 s | 60 s | 0.39 |
| `round16488-the-vtt-save-says-what-it-did` | 20.2 s | 60 s | 0.34 |
| `round16489-the-note-to-moments-press-names-what-it-skipped` | 29.8 s | 90 s | 0.33 |
| `round16480-alt-z-drives-the-import-undo-chip` | 17.9 s | 60 s | 0.30 |
| `round16479-the-language-card-lets-the-page-through` | 7.8 s | 60 s | 0.13 |

`round16392` is the guard my last batch dropped, and it is also the row that shows what a measurement is worth. Its first run
here recorded `rc=124` at 60.2 s - a guard that did not finish inside its own 60 s budget - and alone on a quiet box the same
guard finishes in 33.5 s. The difference was my own instrument: a sandbox restart after the first launch left two measurement
loops running at once, so two guards were booting a browser on one CPU together. The `rc=124` was a fact about the box,
exactly as a red from a loaded sweep is.

Two habits from that, both in the loop rather than in this note: a batch prints the number it will measure and the number it
did, and a second launch looks for a first one before it starts. The record is what the next person reads, and a number
written from a contended box is worse than no number, because it looks like a measurement.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## Fourteen more measured alone' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16499.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16499.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows_now = costs['guards']
declared = sum(1 for g in rows_now if g.get('declared_seconds') is not None)
over = [g['guard'] for g in rows_now if g['seconds'] > g['budget_seconds']]
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    (len(rows_now) == 51, 'the record holds 51 rows (%d)' % len(rows_now)),
    (declared >= 27, 'the rows that declare a budget did not go backwards (%d)' % declared),
    (not over, 'nothing is over the budget it is measured against'),
    ('## Fourteen more measured alone' in backreg, 'the register carries the batch'),
    ('round16392' in backreg, 'the register names the guard whose first measurement was the box'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d declared, %d over' % (len(checks), len(checks), len(rows_now), declared, len(over)))

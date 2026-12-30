#!/usr/bin/env python3
"""Round 16575 (w12): thirteen more guards measured alone, and the line my own instrument read its budget from."""
import io
import json
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

SWEEP = {'recorded_at': '2026-12-30T10:36+05:30', 'source': 'w12 alone-on-the-box batch: 13 of the 14 newest browser guards not in the record (round16505 was already measured), one at a time; round16523 re-measured alone after its declaration was read from the wrong line', 'browser': [{'guard': 'tests/round16534-w17-the-look-reset-says-so.browser.cjs', 'seconds': 51.4, 'ok': True}, {'guard': 'tests/round16484-done-leaves-pick-mode-and-says-so.browser.cjs', 'seconds': 75.9, 'ok': True}, {'guard': 'tests/round16523-remove-quick-opens-reaches-the-rows-the-size-set-aside.browser.cjs', 'seconds': 120.0, 'ok': True}, {'guard': 'tests/round16532-w17-the-preset-save-hands-the-field-the-focus.browser.cjs', 'seconds': 21.5, 'ok': True}, {'guard': 'tests/round16528-w17-the-imports-answer-a-reader-too.browser.cjs', 'seconds': 16.2, 'ok': True}, {'guard': 'tests/round16429-the-link-error-fits-both-buttons.browser.cjs', 'seconds': 90.0, 'ok': True}, {'guard': 'tests/round16527-a-running-queue-row-offers-cancel-at-once.browser.cjs', 'seconds': 15.3, 'ok': True}, {'guard': 'tests/round16525-the-two-workbench-sections-say-their-names.browser.cjs', 'seconds': 64.6, 'ok': True}, {'guard': 'tests/round16512-the-resumes-undo-says-where-it-went.browser.cjs', 'seconds': 48.4, 'ok': True}, {'guard': 'tests/round16514-the-search-line-counts-playlists-as-playlists.browser.cjs', 'seconds': 42.6, 'ok': True}, {'guard': 'tests/round16520-playlist-files-keep-a-non-latin-name.browser.cjs', 'seconds': 51.4, 'ok': True}, {'guard': 'tests/round16518-a-loop-that-stops-stops-on-b.browser.cjs', 'seconds': 37.3, 'ok': True}, {'guard': 'tests/round16513-the-word-drives-the-offer-and-the-drawn-rows.browser.cjs', 'seconds': 33.1, 'ok': True}]}

sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## Thirteen more, and a budget my own instrument read from the wrong line

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16534-w17-the-look-reset-says-so` | 51.4 s | 60 s | 0.86 |
| `round16520-playlist-files-keep-a-non-latin-name` | 51.4 s | 60 s | 0.86 |
| `round16512-the-resumes-undo-says-where-it-went` | 48.4 s | 60 s | 0.81 |
| `round16514-the-search-line-counts-playlists-as-playlists` | 42.6 s | 60 s | 0.71 |
| `round16518-a-loop-that-stops-stops-on-b` | 37.3 s | 60 s | 0.62 |
| `round16513-the-word-drives-the-offer-and-the-drawn-rows` | 33.1 s | 60 s | 0.55 |
| `round16525-the-two-workbench-sections-say-their-names` | 64.6 s | 120 s | 0.54 |
| `round16484-done-leaves-pick-mode-and-says-so` | 75.9 s | 150 s | 0.51 |
| `round16523-remove-quick-opens-reaches-the-rows-the-size-set-aside` | 120.0 s | 240 s | 0.50 |
| `round16429-the-link-error-fits-both-buttons` | 90.0 s | 180 s | 0.50 |
| `round16532-w17-the-preset-save-hands-the-field-the-focus` | 21.5 s | 60 s | 0.36 |
| `round16528-w17-the-imports-answer-a-reader-too` | 16.2 s | 60 s | 0.27 |
| `round16527-a-running-queue-row-offers-cancel-at-once` | 15.3 s | 60 s | 0.26 |

Three of these sit close to their ceiling without crossing it: `round16534-w17-the-look-reset-says-so` and
`round16520-playlist-files-keep-a-non-latin-name` at 0.86 of 60 s, `round16512-the-resumes-undo-says-where-it-went` at 0.81.
They are the next candidates for a signal-based pass, and none of them needs a budget change yet.

The row to read is `round16523-remove-quick-opens-reaches-the-rows-the-size-set-aside`. The batch recorded it as `rc=124` at
60.2 s - a guard that cannot finish - and alone with a longer window it passes in 120 s against the 240 s it declares. The
declaration is on line 10 of the guard, inside its leading comment block, and my measuring loop read `head -1`. So the loop
gave a 240 s guard the 60 s default and killed it, and the record would have said the guard was the problem.

Both readers in the repository already do this right: `scripts/sweep-guards.py` searches the first 4000 characters of the
guard and `scripts/record-guard-costs.py` reads the leading comment block, which is why the record that came out of this batch
carries 240 s for that guard rather than 60. The instrument that was wrong is the loop this lane runs by hand, and it reads
the leading lines now. The lesson is the one this register keeps repeating from the other direction: a number is only worth
the instrument that took it, and the instrument is not the repository.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## Thirteen more, and a budget my own instrument read from the wrong line' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16575.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16575.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows_now = costs['guards']
g = [x for x in rows_now if '16523' in x['guard']]
over = [x['guard'] for x in rows_now if x['seconds'] > x['budget_seconds']]
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    (len(rows_now) == 78, 'the record holds 78 rows (%d)' % len(rows_now)),
    (g and g[0]['seconds'] == 120.0 and g[0]['budget_seconds'] == 240.0, '16523 is recorded at 120 s against 240 s'),
    (not over, 'nothing is over the budget it is measured against'),
    ('## Thirteen more, and a budget my own instrument read from the wrong line' in backreg, 'the register carries the batch'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d over' % (len(checks), len(checks), len(rows_now), len(over)))

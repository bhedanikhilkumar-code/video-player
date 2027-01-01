#!/usr/bin/env python3
"""Round 16476 (w12): the recorder's sweep path reads the declared budget too, and the record takes eleven measured guards."""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

OLD = """            measured[rec['guard']] = {
                'guard': rec['guard'],
                'seconds': round(float(rec.get('seconds') or 0), 1),
                'ok': rec.get('ok'),
                'budget_seconds': kind_budget(rec['guard']),
            }"""
NEW = """            measured[rec['guard']] = with_budget(args.root, {
                'guard': rec['guard'],
                'seconds': round(float(rec.get('seconds') or 0), 1),
                'ok': rec.get('ok'),
            })"""

src = io.open(RECORDER, encoding='utf-8').read()
if 'with_budget(args.root, {' in src and OLD not in src:
    pass  # already this round's tree
else:
    assert src.count(OLD) == 1, 'the sweep path is not the shape this prep replaces (%d)' % src.count(OLD)
    io.open(RECORDER, 'w', encoding='utf-8').write(src.replace(OLD, NEW, 1))

# The batch this round measured, carried with the round: a sweep document on one box is gone with it.
import json
SWEEP = {'recorded_at': '2026-12-30T06:35+05:30', 'source': 'w12 alone-on-the-box batch: the 11 newest browser guards not in the record, one at a time, each killed at its own declared budget', 'browser': [{'guard': 'tests/round16428-the-select-panel-drops-ticks-whose-rows-are-gone.browser.cjs', 'seconds': 27.5, 'ok': True}, {'guard': 'tests/round16426-a-dead-connection-is-named-at-once.browser.cjs', 'seconds': 76.4, 'ok': True}, {'guard': 'tests/round16424-a-removed-waiting-row-still-says-what-waits.browser.cjs', 'seconds': 28.4, 'ok': True}, {'guard': 'tests/round16425-a-repeat-limit-belongs-to-its-loop.browser.cjs', 'seconds': 39.0, 'ok': True}, {'guard': 'tests/round16419-notes-stay-with-their-video.browser.cjs', 'seconds': 41.4, 'ok': True}, {'guard': 'tests/round16411-an-already-lined-up-playlist-says-so.browser.cjs', 'seconds': 45.2, 'ok': True}, {'guard': 'tests/round16412-the-language-card-takes-the-mouse-too.browser.cjs', 'seconds': 13.2, 'ok': True}, {'guard': 'tests/round16403-clear-this-day-leaves-the-other-day.browser.cjs', 'seconds': 75.9, 'ok': True}, {'guard': 'tests/round16396-the-subscriptions-import-names-the-rows-it-skipped.browser.cjs', 'seconds': 24.2, 'ok': True}, {'guard': 'tests/round16397-the-five-remaining-keys-say-youtube-in-the-sheet.browser.cjs', 'seconds': 7.6, 'ok': True}, {'guard': 'tests/round16394-the-empty-shelf-names-the-chip-it-means.browser.cjs', 'seconds': 22.5, 'ok': True}]}
sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    # rows an earlier sweep wrote with the kind default get their declared number too
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## Eleven measured guards, and a writer that only half read the header

The record held 26 of the 6,841 `.browser.cjs` files, so the next batch measured eleven more: the newest guards that were not
in it, one at a time on this box, each killed at the budget its own first line declares. All eleven are green.

| guard | measured | declared | share |
| --- | --- | --- | --- |
| `round16411-an-already-lined-up-playlist-says-so` | 45.2 s | 60 s | 0.75 |
| `round16426-a-dead-connection-is-named-at-once` | 76.4 s | 110 s | 0.69 |
| `round16403-clear-this-day-leaves-the-other-day` | 75.9 s | 110 s | 0.69 |
| `round16425-a-repeat-limit-belongs-to-its-loop` | 39.0 s | 60 s | 0.65 |
| `round16424-a-removed-waiting-row-still-says-what-waits` | 28.4 s | 60 s | 0.47 |
| `round16428-the-select-panel-drops-ticks-whose-rows-are-gone` | 27.5 s | 60 s | 0.46 |
| `round16396-the-subscriptions-import-names-the-rows-it-skipped` | 24.2 s | 60 s | 0.40 |
| `round16394-the-empty-shelf-names-the-chip-it-means` | 22.5 s | 60 s | 0.38 |
| `round16419-notes-stay-with-their-video` | 41.4 s | 120 s | 0.34 |
| `round16412-the-language-card-takes-the-mouse-too` | 13.2 s | 60 s | 0.22 |
| `round16397-the-five-remaining-keys-say-youtube-in-the-sheet` | 7.6 s | 60 s | 0.13 |

None is over 0.8 of its declared budget, so none is next. The batch was asked for twelve and measured eleven: the loop that
read the list used `while read`, the list was written without a trailing newline, and the last line was dropped without a
word. A batch that says how many it will measure and then measures one fewer is the same silence this register keeps
finding - the count is the check.

The row above says the recorder writes the declared budget beside the measured cost. It did that on `--backfill` and not on
the sweep path, which is the path a night's measurement actually takes: the first run of this batch wrote eleven rows with
`budget_seconds: 60` and reported two guards over budget that are not over it - `round16403` at 75.9 s and `round16426` at
76.4 s, each declaring 110 s. Both paths read the header now, and the same sweep document writes 110 for both and leaves the
over-budget list empty.

The check that was missing is the plain one: a writer has more than one path, and a round that changes what a writer records
has to run every path that writes before it calls the change done. The carry check in that round tested `--backfill`, which
is the path the round happened to use.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## Eleven measured guards, and a writer that only half read the header' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16476.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16476.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

import json
costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows = costs['guards']
declared = sum(1 for g in rows if g.get('declared_seconds') is not None)
over = [g['guard'] for g in rows if g['seconds'] > g['budget_seconds']]
back = io.open(RECORDER, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('with_budget(args.root, {' in back, 'the sweep path reads the header'),
    (OLD not in back, 'the kind-default row is gone'),
    (len(rows) == 37, 'the record holds 37 rows (%d)' % len(rows)),
    (declared == 27, '27 of them declare a budget (%d)' % declared),
    (not over, 'nothing is over the budget it is measured against'),
    ('## Eleven measured guards' in backreg, 'the register carries the batch'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d declared, %d over' % (len(checks), len(checks), len(rows), declared, len(over)))

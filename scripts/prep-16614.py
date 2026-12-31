#!/usr/bin/env python3
"""Round 16614 (w12): round16510's budget gets the headroom its own measurements ask for."""
import io
import json
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round16510-the-compare-panel-names-the-playlists-that-exist.browser.cjs')

OLD = ('// GUARD-BUDGET: 110 s - measured 103 s alone on 2026-12-30 (two boots, one compare press, the panel read). It\n'
       '// declared nothing before this, so a sweep gave it the 60 s kind default and killed it mid-run at 60.1 s.\n')
NEW = ('// GUARD-BUDGET: 150 s - measured 103, 103 and 99 s alone on 2026-12-30 (two boots, one compare press, the panel\n'
       '// read). It declared nothing at all before that, so a sweep gave it the 60 s kind default and killed it at 60.1 s.\n'
       '// 110 s was the first budget written here and it left under a tenth of headroom: the same guard on a busy box has\n'
       '// read twice its quiet cost in this register, so the budget has to cover the box, not the best run.\n')

src = io.open(GUARD, encoding='utf-8').read()
if OLD in src:
    src = src.replace(OLD, NEW, 1)
elif 'GUARD-BUDGET: 150 s' not in src:
    sys.exit('the budget line is not the shape this prep replaces')
io.open(GUARD, 'w', encoding='utf-8').write(src)

SWEEP = {'recorded_at': '2026-12-30T11:26+05:30',
         'source': 'w12: round16510 measured alone three times on 2026-12-30 (103, 103 and 99 s)',
         'browser': [{'guard': 'tests/round16510-the-compare-panel-names-the-playlists-that-exist.browser.cjs',
                      'seconds': 103.0, 'ok': True}]}
sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## The budget I set was the tightest thing in the record

`round16510-the-compare-panel-names-the-playlists-that-exist` got its first budget last round: 110 s, from one 103 s
measurement. That is 0.94 of the budget on the best run, which is the defect this register names in round13053 - a guard the
sweep kills on any box that is not quiet.

Measured alone three times: 103 s, 103 s, 99 s. The guard is steady, so the number is right and the headroom was wrong. It
declares 150 s now, the same declaration `round16534-w17-the-look-reset-says-so` carries for its own two boots, and the
reasoning is in the line.

The mistake behind it is worth its own row because I made it twice. The batch table in the previous round ranked guards by
measured seconds over the budget the loop killed them at, and the loop read `head -1`, so every guard that declares its budget
further down the file was ranked against the 60 s default. Two of them - `round16534` at 51.4 s of 150 s and `round16520` at
51.4 s of 90 s - were reported as near their ceiling when they are at 0.34 and 0.57. The record itself was right the whole
time, because the recorder reads the leading comment block; the table I read to the register was not.

The rule: a share is measured against the number the guard declares, and that number is read the way the record reads it -
never against the budget an instrument happened to use.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## The budget I set was the tightest thing in the record' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16614.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16614.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows_now = costs['guards']
g = [x for x in rows_now if '16510' in x['guard']]
over = [x['guard'] for x in rows_now if x['seconds'] > x['budget_seconds']]
back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('GUARD-BUDGET: 150 s' in back, 'round16510 declares 150 s'),
    (g and g[0]['budget_seconds'] == 150.0, 'the record measures it against 150 s'),
    (g and g[0]['seconds'] == 103.0, 'the record keeps the measured 103 s'),
    (len(rows_now) == 78, 'the record still holds 78 rows (%d)' % len(rows_now)),
    (not over, 'nothing is over the budget it is measured against'),
    ('## The budget I set was the tightest thing in the record' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d over' % (len(checks), len(checks), len(rows_now), len(over)))

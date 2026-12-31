#!/usr/bin/env python3
"""Round 16542 (w12): round16505 carries its own video fixture instead of reading one nobody writes."""
import io
import json
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
RECORDER = os.path.join(ROOT, 'scripts', 'record-guard-costs.py')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round16505-the-save-chip-at-the-cap-says-why.browser.cjs')

ANCHOR = "const root = path.resolve(__dirname, '..');\n"
BLOCK = "\n// Round 16542 (w12): this guard read '/tmp/rs3/aa.mp4', a file another round left on one box. Nothing in the repository writes\n// it, so on a fresh box the guard died with a bare ENOENT before it measured anything - the round12410 class. It carries its\n// own one-second 32x32 video now, the same bytes round8751 uses, and makes the directory the path needs.\nconst FIXTURE = '/tmp/rs3/aa.mp4';\nconst FIXTURE_B64 = (\n  'AAAAIGZ0eXBpc29tAAACAGlzb21pc28yYXZjMW1wNDEAAAN2bW9vdgAAAGxtdmhkAAAAAAAAAAAAAAAAAAAD6AAAA+gAAQAA' +\n  'AQAAAAAAAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA' +\n  'AAAAAgAAAqB0cmFrAAAAXHRraGQAAAADAAAAAAAAAAAAAAABAAAAAAAAA+gAAAAAAAAAAAAAAAAAAAAAAAEAAAAAAAAAAAAA' +\n  'AAAAAAABAAAAAAAAAAAAAAAAAABAAAAAACAAAAAgAAAAAAAkZWR0cwAAABxlbHN0AAAAAAAAAAEAAAPoAAAQAAABAAAAAAIY' +\n  'bWRpYQAAACBtZGhkAAAAAAAAAAAAAAAAAAAoAAAAKABVxAAAAAAALWhkbHIAAAAAAAAAAHZpZGUAAAAAAAAAAAAAAABWaWRl' +\n  'b0hhbmRsZXIAAAABw21pbmYAAAAUdm1oZAAAAAEAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAA' +\n  'AQAAAYNzdGJsAAAAv3N0c2QAAAAAAAAAAQAAAK9hdmMxAAAAAAAAAAEAAAAAAAAAAAAAAAAAAAAAACAAIABIAAAASAAAAAAA' +\n  'AAABFUxhdmM2Mi4yOC4xMDMgbGlieDI2NAAAAAAAAAAAAAAAGP//AAAANWF2Y0MBZAAK/+EAGGdkAAqs2UlsBEAAAAMAQAAA' +\n  'AwKDxIllgAEABmjr48siwP34+AAAAAAQcGFzcAAAAAEAAAABAAAAFGJ0cnQAAAAAAAAXaAAAAAAAAAAYc3R0cwAAAAAAAAAB' +\n  'AAAABQAACAAAAAAUc3RzcwAAAAAAAAABAAAAAQAAADhjdHRzAAAAAAAAAAUAAAABAAAQAAAAAAEAACgAAAAAAQAAEAAAAAAB' +\n  'AAAAAAAAAAEAAAgAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAAFAAAAAQAAAChzdHN6AAAAAAAAAAAAAAAFAAACvAAAAA0AAAAM' +\n  'AAAADAAAAAwAAAAUc3RjbwAAAAAAAAABAAADpgAAAGJ1ZHRhAAAAWm1ldGEAAAAAAAAAIWhkbHIAAAAAAAAAAG1kaXJhcHBs' +\n  'AAAAAAAAAAAAAAAALWlsc3QAAAAlqXRvbwAAAB1kYXRhAAAAAQAAAABMYXZmNjIuMTIuMTAzAAAACGZyZWUAAAL1bWRhdAAA' +\n  'Ap8GBf//m9xF6b3m2Ui3lizYINkj7u94MjY0IC0gY29yZSAxNjUgLSBILjI2NC9NUEVHLTQgQVZDIGNvZGVjIC0gQ29weWxl' +\n  'ZnQgMjAwMy0yMDI1IC0gaHR0cDovL3d3dy52aWRlb2xhbi5vcmcveDI2NC5odG1sIC0gb3B0aW9uczogY2FiYWM9MSByZWY9' +\n  'MyBkZWJsb2NrPTE6MDowIGFuYWx5c2U9MHgzOjB4MTEzIG1lPWhleCBzdWJtZT03IHBzeT0xIHBzeV9yZD0xLjAwOjAuMDAg' +\n  'bWl4ZWRfcmVmPTEgbWVfcmFuZ2U9MTYgY2hyb21hX21lPTEgdHJlbGxpcz0xIDh4OGRjdD0xIGNxbT0wIGRlYWR6b25lPTIx' +\n  'LDExIGZhc3RfcHNraXA9MSBjaHJvbWFfcXBfb2Zmc2V0PS0yIHRocmVhZHM9MSBsb29rYWhlYWRfdGhyZWFkcz0xIHNsaWNl' +\n  'ZF90aHJlYWRzPTAgbnI9MCBkZWNpbWF0ZT0xIGludGVybGFjZWQ9MCBibHVyYXlfY29tcGF0PTAgY29uc3RyYWluZWRfaW50' +\n  'cmE9MCBiZnJhbWVzPTMgYl9weXJhbWlkPTIgYl9hZGFwdD0xIGJfYmlhcz0wIGRpcmVjdD0xIHdlaWdodGI9MSBvcGVuX2dv' +\n  'cD0wIHdlaWdodHA9MiBrZXlpbnQ9MjUwIGtleWludF9taW49NSBzY2VuZWN1dD00MCBpbnRyYV9yZWZyZXNoPTAgcmNfbG9v' +\n  'a2FoZWFkPTQwIHJjPWNyZiBtYnRyZWU9MSBjcmY9MjMuMCBxY29tcD0wLjYwIHFwbWluPTAgcXBtYXg9NjkgcXBzdGVwPTQg' +\n  'aXBfcmF0aW89MS40MCBhcT0xOjEuMDAAgAAAABVliIQAEv/+963fgU3DKzVrt923T8EAAAAJQZokbEP//quAAAAACEGeQniC' +\n  'HzUhAAAACAGeYXRD/0RAAAAACAGeY2pD/0RB'\n);\nfunction writeFixture() {\n  try {\n    fs.mkdirSync(path.dirname(FIXTURE), { recursive: true });\n    fs.writeFileSync(FIXTURE, Buffer.from(FIXTURE_B64, 'base64'));\n  } catch (e) {\n    console.error('FAIL round16505: the guard could not write its own video fixture at ' + FIXTURE + ' (' + e.message + ').'\n      + ' The save chip cannot be measured without a file to save, so this is a missing fixture and not a red about the app.');\n    process.exit(1);\n  }\n  if (!fs.existsSync(FIXTURE) || fs.statSync(FIXTURE).size === 0) {\n    console.error('FAIL round16505: the video fixture ' + FIXTURE + ' is missing or empty after it was written, so this guard'\n      + ' cannot measure the save chip. That is a missing fixture, not a red about the app.');\n    process.exit(1);\n  }\n}\nwriteFixture();\n"
BUDGET = ('// GUARD-BUDGET: 60 s - measured 31 s alone on 2026-12-30 with its own fixture (one boot, one save, two shelves read).\n')

src = io.open(GUARD, encoding='utf-8').read()
if 'FIXTURE_B64' not in src:
    assert src.count(ANCHOR) == 1, 'the anchor is not in the guard once (%d)' % src.count(ANCHOR)
    src = src.replace(ANCHOR, ANCHOR + BLOCK, 1)
    src = src.replace("await p.setInputFiles('#offlineFiles432', '/tmp/rs3/aa.mp4');",
                      "await p.setInputFiles('#offlineFiles432', FIXTURE);", 1)
if 'GUARD-BUDGET' not in src:
    src = BUDGET + src
io.open(GUARD, 'w', encoding='utf-8').write(src)

SWEEP = {'recorded_at': '2026-12-30T09:27+05:30', 'source': 'w12: round16505 measured alone after it was given its own fixture', 'browser': [{'guard': 'tests/round16505-the-save-chip-at-the-cap-says-why.browser.cjs', 'seconds': 31.0, 'ok': True}]}
sweep_path = os.path.join(ROOT, '.w12-sweep.json')
io.open(sweep_path, 'w', encoding='utf-8').write(json.dumps(SWEEP))
try:
    subprocess.run([sys.executable, RECORDER, sweep_path, '--root', ROOT], cwd=ROOT, check=True)
    subprocess.run([sys.executable, RECORDER, '--backfill', '--root', ROOT], cwd=ROOT, check=True)
finally:
    os.remove(sweep_path)

ROW = """
## The guard that read a file nobody writes now carries its own

`round16505-the-save-chip-at-the-cap-says-why` fed the shelf a device file at `/tmp/rs3/aa.mp4`. Nothing in the repository
writes that path, so on a fresh box the guard died in 11.6 s with `ENOENT: no such file or directory, stat '/tmp/rs3/aa.mp4'`
before it measured anything: no colour at all, the same class as round12410 and the reason round16222 exists.

It carries its own one-second 32x32 video now - the same bytes `round8751` uses - makes `/tmp/rs3` itself, and removes
nothing, so a second run finds the file already there. With the fixture it passes in 31 s and declares `GUARD-BUDGET: 60 s`,
which it did not declare at all before.

The row matters because of what the guard was doing before: it was not red about the app, and it was not green about it
either. A guard whose first act is to open a file nothing writes measures the box's history, not the page.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## The guard that read a file nobody writes now carries its own' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-costs.json', 'docs/guard-health.md', 'scripts/prep-16542.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16542.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

costs = json.load(open(os.path.join(ROOT, 'docs', 'guard-costs.json'), encoding='utf-8'))
rows_now = costs['guards']
g = [x for x in rows_now if '16505' in x['guard']]
over = [x['guard'] for x in rows_now if x['seconds'] > x['budget_seconds']]
back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('FIXTURE_B64' in back and 'writeFixture();' in back, 'the guard writes its own fixture'),
    ("setInputFiles('#offlineFiles432', FIXTURE)" in back, 'the shelf gets that file'),
    ('GUARD-BUDGET: 60 s' in back, 'the guard declares what it costs'),
    (len(rows_now) == 65, 'the record holds 65 rows (%d)' % len(rows_now)),
    (g and g[0]['seconds'] == 31.0 and g[0]['budget_seconds'] == 60.0, 'the record carries 31 s against 60 s'),
    (not over, 'nothing is over the budget it is measured against'),
    ('## The guard that read a file nobody writes now carries its own' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d, %d rows, %d over' % (len(checks), len(checks), len(rows_now), len(over)))

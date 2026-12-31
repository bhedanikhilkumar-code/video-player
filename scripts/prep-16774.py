#!/usr/bin/env python3
"""Round 16774 (w12): the 30-second rewind rule gets a guard that runs."""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round16774-the-rewind-waits-for-the-30-second-pause-on-a-file.browser.cjs')

GUARD_SRC = '// GUARD-BUDGET: 120 s - two pauses on a real file (31 s and 20 s) plus two boots, measured alone on this box on 2026-12-31.\n//\n// Round 16770 (w12, timers lane): the "Rewind after a pause" row says "After a pause of 30 seconds or more, Play goes back a\n// few seconds". round12729 pins the same rule through the fake player, and it does not finish here - killed at 120 s and again\n// at 300 s with no verdict - so the rule has had no guard that runs. This one measures it on the real path with real seconds:\n// a 31 s pause rewinds by the chosen 5 s, and a 20 s pause does not rewind at all.\nconst assert = require(\'node:assert/strict\');\nconst run = require(\'./round445-harness.cjs\');\n\nrun(async ({ p, boot, pick, files }) => {\n  await boot();\n  await p.evaluate(() => {\n    const pr = JSON.parse(localStorage.getItem(\'vp-prefs.v1\') || \'{}\');\n    pr.rwPause = 5;\n    localStorage.setItem(\'vp-prefs.v1\', JSON.stringify(pr));\n  });\n  await p.reload({ waitUntil: \'domcontentloaded\' });\n  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });\n\n  const pauseFor = async (secs) => {\n    await pick([files[0]]);\n    await p.evaluate(() => { const v = document.querySelector(\'#lpVideo\'); v.currentTime = 8; v.play(); });\n    await p.waitForTimeout(700);\n    await p.evaluate(() => document.querySelector(\'#lpVideo\').pause());\n    const at = await p.evaluate(() => +document.querySelector(\'#lpVideo\').currentTime.toFixed(2));\n    await p.waitForTimeout(secs * 1000);\n    await p.evaluate(() => document.querySelector(\'#lpVideo\').play());\n    await p.waitForTimeout(400);\n    const after = await p.evaluate(() => +document.querySelector(\'#lpVideo\').currentTime.toFixed(2));\n    await p.evaluate(() => document.querySelector(\'#lpVideo\').pause());\n    return { at, after };\n  };\n\n  const long = await pauseFor(31);\n  assert.ok(long.after <= long.at - 3.5 && long.after >= long.at - 6.5,\n    \'a 31 s pause goes back the 5 s the row has picked (paused at \' + long.at + \', played on at \' + long.after + \')\');\n\n  const short = await pauseFor(20);\n  assert.ok(short.after >= short.at - 0.5,\n    \'a 20 s pause is under the 30 s the row names, so it does not go back (paused at \' + short.at + \', played on at \' + short.after + \')\');\n\n  console.log(\'PASS the rewind waits for the 30-second pause the row names, and goes back the seconds picked\');\n});\n'
if not os.path.exists(GUARD):
    io.open(GUARD, 'w', encoding='utf-8').write(GUARD_SRC)

ROW = """
## The 30-second rule gets a guard that runs

`round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` pins "After a pause of 30 seconds or more, Play goes back a
few seconds" through the fake player. It does not finish here: killed at 120 s, then alone at 300 s with no verdict and no
output. So the rule has had no guard that runs, which is the state this register keeps calling a promise with no colour.

`round16774-the-rewind-waits-for-the-30-second-pause-on-a-file` measures the same rule on the real path with real seconds: with
the row set to 5 s, a 31 s pause comes back 5 s earlier and a 20 s pause does not go back at all. It passes in 80 s and
declares 120 s. Red-first: with the row set to 10 s instead of 5, the same guard fails - "a 31 s pause goes back the 5 s the
row has picked (paused at 8.58, played on at 8.95)".

It is a second guard for a rule that already has one, and that is the point: the first one cannot run, so the rule had nothing
behind it. If round12729 is ever re-formed the way round16647 was, this one can go.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## The 30-second rule gets a guard that runs' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16774.py',
                           'tests/round16774-the-rewind-waits-for-the-30-second-pause-on-a-file.browser.cjs']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16774.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('GUARD-BUDGET: 120 s' in back, 'the guard declares its budget'),
    ('a 20 s pause is under the 30 s' in back, 'it measures both sides of the threshold'),
    ('## The 30-second rule gets a guard that runs' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

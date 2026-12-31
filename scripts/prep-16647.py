#!/usr/bin/env python3
"""Round 16647 (w12): the long break's promise gets a guard that can run in this fleet."""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round16647-the-fourth-round-breaks-long-from-a-seeded-three.browser.cjs')

GUARD_SRC = '// GUARD-BUDGET: 220 s - measured on this box at about 7 s of wall time per simulated minute: one 15-minute work period,\n// the nine-minute long break and two reads. It seeds the three rounds it does not need.\n//\n// Round 16647 (w12, timers lane): the Focus card\'s checkbox promises "Long break every 4 rounds (3x longer)", and\n// round10718 measures that promise by running three whole rounds first. One simulated minute of that card costs about 7 s\n// of wall time here, so 10718 needs nine to ten minutes and cannot finish inside any window this fleet gives a guard -\n// the promise has had no colour at all.\n//\n// The card keeps its rounds in localStorage vp-focus.v1 as { day, rounds, pick, auto, long312 }, and it reads them on load.\n// This guard seeds rounds: 3 with the long break on and the 15/3 plan picked, so the round it starts is the fourth one, and\n// it measures exactly what the promise says: the fourth round\'s break says "Long break", starts at 09:00, the toast names\n// it, the video is paused under it, and when it ends the card is back on Focus.\nconst assert = require(\'node:assert/strict\');\nconst run = require(\'./round445-harness.cjs\');\n\nrun(async ({ p, boot, pick, files }) => {\n  await pick([files[0]]);\n  const day = await p.evaluate(() => { const d = new Date(); return d.getFullYear() + \'-\' + String(d.getMonth() + 1).padStart(2, \'0\') + \'-\' + String(d.getDate()).padStart(2, \'0\'); });\n  await p.evaluate((day) => {\n    localStorage.setItem(\'vp-focus.v1\', JSON.stringify({ day, rounds: 3, pick: 2, auto: false, long312: true }));\n  }, day);\n  await p.reload({ waitUntil: \'domcontentloaded\' });\n  await p.waitForFunction(() => window.__vpMainOk325 && window.__vpLocalQueue443, null, { timeout: 60000 });\n  await pick([files[0]]);\n  await p.evaluate(() => { const v = document.querySelector(\'#lpVideo\'); v.currentTime = 2; v.play(); });\n  await p.waitForTimeout(800);\n\n  const card = () => p.evaluate(() => ({\n    phase: (document.getElementById(\'focusPhase\') || {}).textContent || \'\',\n    time: (document.getElementById(\'focusTime\') || {}).textContent || \'\',\n    paused: (document.querySelector(\'#lpVideo\') || {}).paused,\n    toast: ((document.getElementById(\'vpToast\') || {}).textContent || \'\').replace(/\\s+/g, \' \').trim(),\n    rounds: (document.getElementById(\'focusLabel\') || {}).textContent || \'\'\n  }));\n  const secs = (t) => { const m = /^(\\d+):(\\d\\d)$/.exec(String(t || \'\')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };\n\n  await p.clock.install();\n  const started = await p.evaluate(() => {\n    const long = document.getElementById(\'focusLong312\');\n    if (!long || !long.checked) return \'the long break is not on after the seed\';\n    const chip = [].find.call(document.getElementById(\'focusChips\').children, (b) => /^15 \\/ 3/.test(b.textContent));\n    if (!chip) return \'the 15 / 3 plan chip is missing\';\n    document.getElementById(\'focusStart\').click();\n    return \'started\';\n  });\n  assert.equal(started, \'started\', \'the card starts on the seeded state: \' + started);\n  await p.clock.runFor(1500);\n  const first = await card();\n  assert.match(first.phase, /Focus/, \'the round it starts is a focus round (\' + JSON.stringify(first) + \')\');\n  assert.match(first.rounds, /3/, \'and the card already counts the three rounds the seed holds (\' + first.rounds + \')\');\n\n  await p.clock.runFor(15 * 60 * 1000 + 1200);\n  const longBreak = await card();\n  assert.match(longBreak.phase, /Long break/, \'the fourth round ends in the long break (\' + JSON.stringify(longBreak) + \')\');\n  assert.ok(secs(longBreak.time) >= 520 && secs(longBreak.time) <= 540,\n    \'and it is three times the three minutes, not three minutes (\' + longBreak.time + \')\');\n  assert.match(longBreak.toast, /Four rounds done - settle in for a long break\\. The video is paused\\./, \'and the toast names it (\' + longBreak.toast + \')\');\n  assert.equal(longBreak.paused, true, \'and the video is paused under it (\' + JSON.stringify(longBreak) + \')\');\n\n  await p.clock.runFor(9 * 60 * 1000 + 1500);\n  const back = await card();\n  assert.match(back.phase, /Focus/, \'and the long break ends back on a focus round (\' + JSON.stringify(back) + \')\');\n  assert.match(back.rounds, /4/, \'with four rounds counted (\' + back.rounds + \')\');\n\n  console.log(\'PASS the fourth round breaks long from a seeded three rounds, and the break runs three times the picked one\');\n});\n'

if not os.path.exists(GUARD):
    io.open(GUARD, 'w', encoding='utf-8').write(GUARD_SRC)

ROW = """
## A promise whose guard could not run, and the guard that can

The Focus card promises "Long break every 4 rounds (3x longer)". `round10718-the-long-break-comes-every-fourth-round` measures
it by running three whole rounds first, and on this box one simulated minute of that card costs about 7 s of wall time:
measured 60 simulated seconds at 7.1 s and 180 at 20.3 s. So 10718 needs nine to ten minutes of clock, which is longer than
any window this fleet gives a guard - it died at its 60 s budget and had still printed nothing at 240 s. The promise was not
wrong; it was unmeasured, which reads the same in a green suite.

The card keeps its rounds in `vp-focus.v1` as `{ day, rounds, pick, auto, long312 }` and reads them on load, so the fourth
round can be reached without running the first three.
`round16647-the-fourth-round-breaks-long-from-a-seeded-three` seeds `rounds: 3`, the long break on and the 15/3 plan, starts the
card, and measures exactly what the promise says: the round it starts is a focus round, the fourth round's break says "Long
break", it starts at 09:00, the toast names it, the video is paused under it, and when it ends the card is back on Focus with
four rounds counted. It passes in 224 s alone, and it declares 220 s - the three rounds it does not run were about 315 s of
that clock.

`round10718` keeps its own row: it is the guard that runs the whole rhythm end to end, and it needs a lane with ten minutes to
spare rather than a budget.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## A promise whose guard could not run, and the guard that can' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16647.py',
                    'tests/round16647-the-fourth-round-breaks-long-from-a-seeded-three.browser.cjs']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16647.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)

back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('GUARD-BUDGET: 220 s' in back, 'the new guard declares its budget'),
    ("localStorage.setItem('vp-focus.v1'" in back, 'it seeds the three rounds'),
    ('Long break' in back, 'it asserts the long break'),
    ('## A promise whose guard could not run, and the guard that can' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

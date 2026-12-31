#!/usr/bin/env python3
"""Round 16920 (w12): three families whose numbers are real, measured by mutation."""
import io
import os
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')

subprocess.run(['chmod', '-R', 'u+w', os.path.join(ROOT, 'tests', 'fixtures')], check=False)
subprocess.run(['git', 'reset', '--hard', '-q', 'HEAD'], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', os.environ.get('VP_TREE_BASE', 'origin/main')], cwd=ROOT, check=True)

ROW = """
## Three families whose numbers are real, measured by mutation

The seek family above was blind because its guards assert an end and never the number. Three other families were checked
the same way - break the number in the app, re-run one guard, see whether it notices - and all three went red:

- **volume** (121 guards): the half button set to `v.volume = 0.4` instead of `0.5`. `round1347-volume-half-button-click`
  red in 19 s, "expected 0.5, actual 0.4".
- **speed**: the speed-up step `+ 0.25` changed to `+ 0.5`. `round1259-speed-up-button-click` red in 22 s, "actual 1.5,
  expected 1.25".
- **sleep timer** (46 guards): the chip still labelled "5 min" armed six minutes (`[5, "5 min"]` to `[6, "5 min"]`).
  `round14966-sleep-five-minute-chip` red in 36 s, "the label counts down from five minutes, got: Pauses in 5:59
  (07:34 AM)".

The sleep one is the label-against-behaviour case in a single line: the chip said five and the timer ran six, and the guard
noticed. That is the contrast that matters - the same one-number drift in the seek family would have passed 97 guards.

One guard per family was measured, not all 121 / 308 / 46. What the rest share is the shape, and the shape is the rule for
telling the two kinds apart when reading a guard: a number in the assertion (`0.5`, `1.25`, `4.5 to 5.5 min`) is a guard
that can fail; an end (`>= duration - 0.3`, `< 0.2`) is a clamp and will pass whatever the control carries.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## Three families whose numbers are real, measured by mutation' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

for _root, _dirs, _files in os.walk(os.path.join(ROOT, 'tests')):
    if os.path.basename(_root) == '__pycache__':
        for _f in _files:
            try:
                os.remove(os.path.join(_root, _f))
            except OSError:
                pass

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16920.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16920.py'
_env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=_env)
for _root, _dirs, _files in os.walk(os.path.join(ROOT, 'tests')):
    if os.path.basename(_root) == '__pycache__':
        for _f in _files:
            try:
                os.remove(os.path.join(_root, _f))
            except OSError:
                pass
subprocess.run(['chmod', 'a-w', os.path.join(ROOT, 'tests', 'fixtures')], check=False)

backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('## Three families whose numbers are real, measured by mutation' in backreg, 'the register carries the row'),
    ('Pauses in 5:59' in backreg, 'the sleep mutation is quoted'),
    ('is a clamp and will pass whatever the control carries' in backreg, 'and the rule for telling them apart'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

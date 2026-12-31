#!/usr/bin/env python3
"""Round 16862 (w12): the Forward 3000 seconds guard could not tell 3000 from 5."""
import io
import os
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
G = os.path.join(ROOT, 'tests', 'round3003-forward-3000-seconds-button-click.browser.cjs')

# First line, as main asked: a test-only prep leaves exactly the bundle the base's index.html names.
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', os.environ.get('VP_TREE_BASE', 'origin/main')], cwd=ROOT, check=True)

GUARD = r'''// GUARD-BUDGET: 60 s - one boot and two clicks on the real app, measured alone on this box on 2026-12-31 (20 s).
//
// Round 3003: the Forward 3000 seconds button moves the open file forward 3000 seconds, stopping at the end.
// Round 16862 (w12): the guard never measured the 3000. The fixture is a two-second WAV and the handler is
// Math.min(v.duration || 0, (v.currentTime || 0) + 3000), so any step of 1.7 s or more clamps to the end -
// measured: with the step changed from 3000 to 5 in app-3, the guard still passed ("after=2", the end of the
// file). The number in the button's name is its promise, so the second half of this guard reads the position
// the handler asks for, with the media element's own clock taken out of the way: duration reads 100000 and
// currentTime records what is written to it. Red-first: with the step at 5 the repaired guard fails -
// "the button moves the file forward the 3000 seconds its name says (asked for 5.3)".
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);

  // The promise round 316 wrote: it stops at the end of the file.
  await p.evaluate(() => { lpVideo.pause(); lpVideo.currentTime = 0.3; });
  await p.locator('#lpFwd3000Btn').click();
  await p.waitForTimeout(300);
  assert.ok(await p.evaluate(() => lpVideo.currentTime >= lpVideo.duration - 0.3),
    'on a file shorter than the step the click lands at the end');

  // The promise the button's name makes: the step itself.
  const jumped = await p.evaluate(() => {
    const v = lpVideo;
    let asked = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', {
      configurable: true,
      get: function () { return 0.3; },
      set: function (x) { asked = x; }
    });
    document.getElementById('lpFwd3000Btn').click();
    return asked;
  });
  assert.ok(jumped !== null, 'the button asks the file to move at all');
  assert.ok(jumped > 2999 && jumped < 3001,
    'the button moves the file forward the 3000 seconds its name says (asked for ' + jumped + ')');

  assert.deepEqual(errors, []);
  console.log('PASS the Forward 3000 seconds button moves the file forward 3000 seconds, stopping at the end');
});
'''

ROW = """
## A guard named for 3000 seconds that could not tell 3000 from 5

`round3003-forward-3000-seconds-button-click` is named for the number in the button, and what it measured was the
button reaching the end of the file. The fixture is a two-second WAV (`round799-sqrt-fixture`), and the handler is
`Math.min(v.duration || 0, (v.currentTime || 0) + 3000)`, so every step of 1.7 s or more lands on the same position.
Measured on the base bundle: with the step changed from 3000 to 5 in `app-3`, the guard still passed - `after=2`, the
end of the file, exactly as before the change.

The repair takes the media element's clock out of the way: `duration` reads 100000 and `currentTime` records what the
handler writes to it, so the guard reads the number the button asks for, 3000.3, instead of where the file ends up.
Red-first: with the same 3000-to-5 mutation in place, the repaired guard fails - "the button moves the file forward the
3000 seconds its name says (asked for 5.3)". The clamp half stays: on the real two-second file the click still lands at
the end.

The shape to look for elsewhere: a guard whose subject is a step, an offset or a duration, run against a fixture
shorter than the step. The position it asserts is the clamp, and the number in its name is unchecked. Measured here on
this one guard; the rest of the "N seconds" seek family in `tests/` has not been mutation-tested, so the others are
suspect, not proven.

Its sibling `round3002-forward-3000-seconds-button` reads the button's text and never presses it, which is the label
half of the pair by design. It is green and it stays.
"""

io.open(G, 'w', encoding='utf-8').write(GUARD)
reg = io.open(REG, encoding='utf-8').read()
if '## A guard named for 3000 seconds that could not tell 3000 from 5' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

for _root, _dirs, _files in os.walk(os.path.join(ROOT, 'tests')):
    if os.path.basename(_root) == '__pycache__':
        for _f in _files:
            try:
                os.remove(os.path.join(_root, _f))
            except OSError:
                pass

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16862.py',
                           'tests/round3003-forward-3000-seconds-button-click.browser.cjs']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16862.py'
_env = dict(os.environ, PYTHONDONTWRITEBYTECODE='1')
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=_env)
# mkpatch imports tests/fixtures/sha-normalize.py, which leaves a .pyc the prepush check then demands be
# committed; the bytecode is nobody's work, so it goes before the tree is gated.
for _root, _dirs, _files in os.walk(os.path.join(ROOT, 'tests')):
    if os.path.basename(_root) == '__pycache__':
        for _f in _files:
            try:
                os.remove(os.path.join(_root, _f))
            except OSError:
                pass
back = io.open(G, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('the button moves the file forward the 3000 seconds its name says' in back, 'the guard measures the step'),
    ('on a file shorter than the step the click lands at the end' in back, 'and keeps the clamp half'),
    ('## A guard named for 3000 seconds that could not tell 3000 from 5' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

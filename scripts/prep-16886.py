#!/usr/bin/env python3
"""Round 16886 (w12): one guard for the 103 seek buttons whose numbers nothing checked."""
import io
import os
import subprocess
import sys

sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
G = os.path.join(ROOT, 'tests', 'round16886-every-seek-button-asks-for-the-number-in-its-name.browser.cjs')

# Order main settled: a writable fixtures dir, then the reset, then the base's bundle, then the repair.
subprocess.run(['chmod', '-R', 'u+w', os.path.join(ROOT, 'tests', 'fixtures')], check=False)
subprocess.run(['git', 'reset', '--hard', '-q', 'HEAD'], cwd=ROOT, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', os.environ.get('VP_TREE_BASE', 'origin/main')], cwd=ROOT, check=True)

GUARD = r'''// GUARD-BUDGET: 120 s - one boot and 103 clicks on the real app, measured alone on this box on 2026-12-31 (45 s).
//
// Round 16886 (w12): the "N seconds" seek family had 97 click guards and none of them read the number. Every one
// measured the button reaching an end - forward "currentTime >= duration - 0.3", back "currentTime < 0.2" from
// 1.5 - and the fixture is a two-second WAV, so any step above about 1.7 s lands on the same position. Measured
// on the base bundle: every seek constant in app-3 set to 7 s (40 forward handlers, 59 back), and six of the 97
// guards re-run alone - back 15, back 300, back 6000, forward 15, forward 300, forward 6000 - all six green.
//
// This guard reads the number instead, for the whole family in one boot. The media element's clock is taken out
// of the way: duration reads 100000 and currentTime reads 50000 and records what is written to it, so a forward
// button must ask for 50000 + N and a back button for 50000 - N, N being the number in its own id. Red-first: with
// the same all-steps-to-7 mutation in place, 98 of the 103 buttons are wrong.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  await p.locator('#lpFile').setInputFiles(require('./round799-sqrt-fixture.cjs')());
  await p.waitForFunction(() => lpVideo.readyState >= 2);
  await p.waitForTimeout(500);

  const rows = await p.evaluate(() => {
    const v = lpVideo, HERE = 50000;
    let asked = null;
    Object.defineProperty(v, 'duration', { configurable: true, get: function () { return 100000; } });
    Object.defineProperty(v, 'currentTime', {
      configurable: true,
      get: function () { return HERE; },
      set: function (x) { asked = x; }
    });
    const ids = [].slice.call(document.querySelectorAll('[id^="lpFwd"],[id^="lpBack"]'))
      .map(function (b) { return b.id; })
      .filter(function (id) { return /^lp(Fwd|Back)\d+Btn$/.test(id); });
    return ids.map(function (id) {
      const m = id.match(/^lp(Fwd|Back)(\d+)Btn$/);
      asked = null;
      let err = '';
      try { document.getElementById(id).click(); } catch (e) { err = String(e); }
      return { id: id, dir: m[1], n: +m[2], asked: asked, err: err };
    });
  });

  assert.ok(rows.length >= 100, 'the page still offers the seek family (' + rows.length + ' buttons)');
  const wrong = rows.filter(function (r) {
    if (r.err || r.asked === null) return true;
    const want = 50000 + (r.dir === 'Fwd' ? r.n : -r.n);
    return Math.abs(r.asked - want) > 0.001;
  });
  const first = wrong.slice(0, 6).map(function (r) {
    return r.id + ' asked ' + r.asked + (r.err ? ' (' + r.err + ')' : '');
  }).join('; ');
  assert.equal(wrong.length, 0,
    'every seek button asks for the seconds in its name (' + wrong.length + ' of ' + rows.length + ' wrong: ' + first + ')');

  assert.deepEqual(errors, []);
  console.log('PASS all ' + rows.length + ' seek buttons ask for the seconds their names say');
});
'''

ROW = """
## 103 seek buttons whose numbers nothing checked

97 click guards cover the "N seconds" seek family. Every one of them measures the button reaching an end: forward
asserts `currentTime >= duration - 0.3`, back asserts `currentTime < 0.2` from 1.5. The fixture is a two-second WAV
(`round799-sqrt-fixture`), so any step above about 1.7 s lands on the same position, and the number in the button's name
is never read. `round1803-back-15-seconds-button-click` and `round1851-back-3-seconds-button-click` are the same file
apart from the button id, and both pass on the same measurement.

Measured on the base bundle: every seek constant in `app-3` set to 7 s (40 forward handlers, 59 back). Six of the 97
guards re-run alone under that mutation - back 15, back 300, back 6000, forward 15, forward 300, forward 6000 - all six
stayed green, between 19 and 25 s each. The other 91 are the same shape and were not run; this is measured on six and
inferred for the rest.

`round16886-every-seek-button-asks-for-the-number-in-its-name` covers the whole family in one boot instead of 97 repairs.
It stubs the media element (duration reads 100000, `currentTime` reads 50000 and records what is written), clicks every
`lpFwd<N>Btn` and `lpBack<N>Btn` the page has, and asserts each asks for the number in its own id in the right direction.
Clean: 103 buttons, 0 wrong, 45 s, declares 120 s. Under the same all-steps-to-7 mutation: 98 of the 103 wrong. It also
fails when the page offers fewer than 100 of these buttons, so it cannot go quiet by finding nothing.

The old guards stay: their clamp promise is real and they check it. They are named for a number they never read, which is
now the family guard's job. The shape, for the next reader: a family of guards that each drive one control and assert a
clamp will pass whatever number the control carries - one guard that reads the number covers all of them.
"""

io.open(G, 'w', encoding='utf-8').write(GUARD)
reg = io.open(REG, encoding='utf-8').read()
if '## 103 seek buttons whose numbers nothing checked' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

for _root, _dirs, _files in os.walk(os.path.join(ROOT, 'tests')):
    if os.path.basename(_root) == '__pycache__':
        for _f in _files:
            try:
                os.remove(os.path.join(_root, _f))
            except OSError:
                pass

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16886.py',
                           'tests/round16886-every-seek-button-asks-for-the-number-in-its-name.browser.cjs']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16886.py'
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

# last: the fixtures dir goes read-only again, so land.py's own import of sha-normalize.py cannot leave a .pyc
# the prepush check would then demand in the commit
subprocess.run(['chmod', 'a-w', os.path.join(ROOT, 'tests', 'fixtures')], check=False)

back = io.open(G, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('every seek button asks for the seconds in its name' in back, 'the guard asserts the numbers'),
    ('rows.length >= 100' in back, 'and cannot go quiet by finding nothing'),
    ('## 103 seek buttons whose numbers nothing checked' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

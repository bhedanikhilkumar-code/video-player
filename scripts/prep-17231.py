#!/usr/bin/env python3
"""Round 17231 (w12): round12729 re-formed - the 30-second rewind boundary, measured in eighty-four seconds."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17231.py', 'tests/round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17231'
SRC = r'''// GUARD-BUDGET: 110 s - four cases on one page, each with its own reload (5 s chip, 10 s chip, a 29 second break, the row
// off), measured 85 s alone on this box; the pause lengths are jumped, not replayed, so the cost is the four boots.
// Run with: node tests/round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause.browser.cjs
//
// Round 12729 (lane 11, the settings sentences). The Rewind after a pause row says: "After a pause of 30 seconds or more,
// Play goes back a few seconds so the story comes back to you."
//
// A pin, test-only, of the rule at its boundary, measured with the page clock: a 30-second break rewinds, a 29-second
// break does not, off means off, and the seconds it goes back are the ones picked on the chips (5 vs 10 differ by five).
//
// Round 17231 re-formed it so it can run in a lane. It drove each break with p.clock.runFor(breakMs), which replays every
// timer the page sets tick by tick, and it never finished: killed at 120 s, then alone at 300 s with no verdict. The breaks
// are jumped now (p.clock.fastForward), and the second the video sat at is pinned with the fixture's own hold, because
// between deliveries the app's own clock drifts and the seek then carries the drift instead of the number the chips name.
// What the rule reads is still the app's own Date.now() pair - pause stamp and resume - so the 30 second boundary is
// measured, not simulated away: 29 s sends nothing and 30 s sends exactly one seek.
const assert = require('node:assert/strict');
require('./round538-harness.cjs')(async ({ p, errors }) => {
  const fake = require('./fake-player-iframe.cjs');
  const seeks = async () => (await fake.commands(p)).filter((c) => c.func === 'seekTo').map((c) => c.args[0]);
  let clocked = false;
  const run = async (rwPause, breakMs) => {
    await p.evaluate((rwPause) => {
      localStorage.clear();
      localStorage.setItem('vp-prefs.v1', JSON.stringify({ lang: 'en', langPick360: true, lowFxHinted: true, rwPause: rwPause }));
      localStorage.setItem('vp-library.v1', JSON.stringify({ queue: [], favs: [], hist: [], later: [] }));
    }, rwPause);
    await p.reload({ waitUntil: 'load' });
    await p.waitForFunction(() => window.__vpMainOk325 === true, null, { timeout: 60000 });
    await fake.install(p);
    await p.evaluate(() => { document.getElementById('linkInput').value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ'; document.getElementById('loadBtn').click(); });
    await p.waitForTimeout(2500);
    // one fake clock for the whole guard: the app's pause stamp and its resume reading both come from it
    if (!clocked) { await p.clock.install({ time: new Date('2026-12-19T12:00:00') }); clocked = true; }
    const frame = await fake.playerFrame(p);
    const before = (await seeks()).length;
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    // the video sits at 1:00 and stays there: the hold keeps reporting the same currentTime until the case lets go
    await frame.evaluate(() => window.__fakeHold(60));
    await frame.evaluate(() => reply({ event: 'infoDelivery', info: { currentTime: 60, duration: 200, muted: false } }));
    await p.waitForTimeout(700);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 2 }));
    await p.waitForTimeout(400);
    await p.clock.fastForward(breakMs);
    await frame.evaluate(() => reply({ event: 'onStateChange', info: 1 }));
    await p.waitForTimeout(700);
    const after = await seeks();
    await frame.evaluate(() => window.__fakeRelease());
    return after.slice(before);
  };

  const five = await run(5, 30000);
  assert.equal(five.length, 1, 'a 30-second break rewinds once: ' + JSON.stringify(five));
  assert.equal(five[0], 55, 'and it goes back the five seconds the chip names, from the second the video sat at: ' + JSON.stringify(five));

  const ten = await run(10, 30000);
  assert.equal(ten.length, 1, 'a 30-second break rewinds once with 10 picked too: ' + JSON.stringify(ten));
  assert.ok(five[0] - ten[0] > 0 && Math.abs((five[0] - ten[0]) - 5) <= 2,
    'the 10-second chip goes back five seconds further than the 5-second one: 5s -> ' + five[0] + ', 10s -> ' + ten[0]);

  const short = await run(5, 29000);
  assert.equal(short.length, 0, 'a 29-second break is not 30, so Play does not rewind: ' + JSON.stringify(short));

  const off = await run(0, 30000);
  assert.equal(off.length, 0, 'with the row off, a long break does not rewind: ' + JSON.stringify(off));

  assert.deepEqual(errors, []);
  console.log('round12729: the rewind waits for the 30-second pause it names, and goes back the seconds picked');
}).catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });

'''
EDITS = [
  ("| `round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` | nothing (60 s default) | killed at 120 s, no verdict |",
   "| `round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` | 110 s since round 17231 | 84 s - green, and red under both mutations of the rule |"),
  ("`round12729` is the one\nstill waiting.",
   """`round12729` was the last one
still waiting, and round 17231 re-formed it too: the four cases jump their breaks instead of replaying them and pin the
second the video sat at with the fixture's own hold, so it finishes in 84 s with a 110 s budget - green, and red under both
mutations (the 30 second threshold to 29000 lets a 29 second break rewind, and the picked seconds to a fixed 5 puts the 10 s
chip on 55 as well). All three guards that simulate time now have a colour."""),
  ("""`round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` pins "After a pause of 30 seconds or more, Play goes back a
few seconds" through the fake player. It does not finish here: killed at 120 s, then alone at 300 s with no verdict and no
output. So the rule has had no guard that runs, which is the state this register keeps calling a promise with no colour.""",
   """`round12729-a-pin-that-the-rewind-waits-for-the-30-second-pause` pins "After a pause of 30 seconds or more, Play goes back a
few seconds" through the fake player. It did not finish for a long time - killed at 120 s, then alone at 300 s with no verdict
and no output - so the rule had no guard that runs, the state this register keeps calling a promise with no colour. Round
17231 re-formed it: 84 s, a 110 s budget declared, and both mutations of the rule red."""),
]


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17231.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

try:
    here = io.open(G, encoding='utf-8').read()
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    here, reg0 = '', ''

if MARK in here and MARK in reg0:
    print('already')
    plan(git_head())
    sys.exit(0)

reg = reg0
for old, new in EDITS:
    if reg.count(old) != 1:
        sys.exit('register anchor %r appears %d times' % (old[:70], reg.count(old)))
    reg = reg.replace(old, new)
io.open(G, 'w', encoding='utf-8').write(SRC)
io.open(REG, 'w', encoding='utf-8').write(reg)
_dest = os.path.join(ROOT, 'scripts', 'prep-17231.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17231.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17231 re-formed it' not in back or 'GUARD-BUDGET: 110 s' not in back:
    sys.exit('carry check failed: the guard is not the re-formed one')
if '17231 re-formed' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record 17231')
plan(base)

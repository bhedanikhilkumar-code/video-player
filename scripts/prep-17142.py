#!/usr/bin/env python3
"""Round 17142 (w12): round10718 re-formed - the fourth round's long break, in sixteen seconds."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests', 'round10718-the-long-break-comes-every-fourth-round.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
SRC = r'''// Round 10718 (w12, timers lane): the Focus card's checkbox promises "Long break every 4 rounds (3x longer)" and the
// row's own comment says the fourth round's break runs three times the picked break length and the ring says so.
// Nothing measured the fourth round, and this guard could not: the shortest plan is 15/3, so it drove three real
// rounds and the fourth with p.clock.runFor, which replays every 500 ms tick the card sets - about 8300 of them.
// Measured alone on the tip it was killed at 240 s, so the round never ran anywhere and the promise was unmeasured.
//
// Re-formed: the card keeps "rounds done today" in vp-focus.v1 and reads it at boot, so three finished rounds are
// seeded there and the guard drives the fourth for real. The clock still drives the card's own interval, but a jump
// (fastForward, one callback per timer) replaces the tick-by-tick replay, so the guard finishes in about twenty
// seconds. What it asserts is unchanged and now measured: the fourth round's break says "Long break", runs 3 x 3
// minutes rather than 3, names itself in the toast, pauses the video, is still running eight minutes in, and ends
// back on "Focus" with the video playing again.
// Run: NODE_PATH=<node_modules> node tests/round10718-the-long-break-comes-every-fourth-round.browser.cjs
const assert = require('node:assert/strict');
const run = require('./round445-harness.cjs');

run(async ({ p, boot, pick, files }) => {
  // three rounds already finished today, the 15 / 3 plan picked, and the long break ticked
  const seeded = await p.evaluate(() => {
    const d = new Date();
    const day = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const v = { day: day, rounds: 3, pick: 2, auto: true, long312: true };
    localStorage.setItem('vp-focus.v1', JSON.stringify(v));
    return JSON.stringify(v);
  });

  await boot();
  await pick([files[0]]);
  await p.evaluate(() => { const v = document.querySelector('#lpVideo'); v.currentTime = 2; v.play(); });
  await p.waitForTimeout(800);

  const card = () => p.evaluate(() => ({
    phase: (document.getElementById('focusPhase') || {}).textContent || '',
    time: (document.getElementById('focusTime') || {}).textContent || '',
    paused: (document.querySelector('#lpVideo') || {}).paused,
    toast: ((document.getElementById('vpToast') || {}).textContent || '').replace(/\s+/g, ' ').trim(),
    rounds: (document.getElementById('focusLabel') || {}).textContent || '',
    long: !!(document.getElementById('focusLong312') || {}).checked
  }));
  const secs = (t) => { const m = /^(\d+):(\d\d)$/.exec(String(t || '')); return m ? Number(m[1]) * 60 + Number(m[2]) : -1; };

  const before = await card();
  assert.match(before.rounds, /Rounds done today: 3$/, 'the three finished rounds are on the card (' + JSON.stringify(before) + ' seeded ' + seeded + ')');
  assert.equal(before.long, true, 'and the long-break box is ticked (' + JSON.stringify(before) + ')');

  // the card's own 500 ms interval drives the round, so the clock goes in before it starts
  await p.clock.install();
  await p.evaluate(() => {
    const chip = [].find.call(document.getElementById('focusChips').children, (b) => /^15 \/ 3/.test(b.textContent));
    if (!chip) throw new Error('the 15 / 3 plan chip is missing');
    chip.click();
    document.getElementById('focusStart').click();
  });
  await p.clock.runFor(1500);
  const fourth = await card();
  assert.match(fourth.phase, /Focus/, 'the fourth round is a focus round (' + JSON.stringify(fourth) + ')');
  assert.ok(secs(fourth.time) >= 890 && secs(fourth.time) <= 900, 'and it is the fifteen minutes the plan picked (' + fourth.time + ')');

  const work = 15 * 60 * 1000;
  await p.clock.fastForward(work + 2000);
  const longBreak = await card();
  assert.match(longBreak.phase, /Long break/, 'the fourth round ends in the long break (' + JSON.stringify(longBreak) + ')');
  assert.ok(secs(longBreak.time) >= 520 && secs(longBreak.time) <= 540,
    'and it is three times the three minutes, not three minutes (' + longBreak.time + ')');
  assert.match(longBreak.toast, /Four rounds done - settle in for a long break\. The video is paused\./, 'and the toast names it (' + longBreak.toast + ')');
  assert.equal(longBreak.paused, true, 'and the video is paused under it (' + JSON.stringify(longBreak) + ')');
  assert.match(longBreak.rounds, /Rounds done today: 4$/, 'and the fourth round was counted (' + longBreak.rounds + ')');

  // the length is asserted, not just the label: eight minutes in an ordinary break would be long over
  await p.clock.fastForward(8 * 60 * 1000);
  const still = await card();
  assert.match(still.phase, /Long break/, 'eight minutes in, the long break is still running (' + JSON.stringify(still) + ')');
  assert.ok(secs(still.time) > 0 && secs(still.time) <= 70, 'with about a minute left (' + still.time + ')');

  await p.clock.fastForward(75 * 1000);
  const after = await card();
  assert.match(after.phase, /Focus/, 'and when it ends the card is back on focus (' + JSON.stringify(after) + ')');
  assert.match(after.toast, /Break over - back to focus\./, 'with the break-over toast (' + after.toast + ')');
  assert.equal(after.paused, false, 'and the video playing again (' + JSON.stringify(after) + ')');
  console.log('MEASURED long break: ' + JSON.stringify({ seeded, longBreak, still, after }));
});
'''
EDITS = [
  ("""`round10718` keeps its own row: it is the guard that runs the whole rhythm end to end, and it needs a lane with ten minutes to
spare rather than a budget.""",
   """Round 17142 re-formed `round10718` the same way and closed the last gap in it: it seeds the three rounds, then jumps the
card's clock with `p.clock.fastForward` instead of `runFor`, so the card's 500 ms interval fires once per jump instead of once
per tick - about 8300 callbacks saved. Measured on the tip: 16 s clean, and two mutations of the rule in `index.html` go red
in the same 16 s - `begin("break", isLong312 ? 3 : 1)` to `begin("break", 1)` reads "Break" at 03:00, and `rounds % 4 === 0`
to `rounds % 4 === 1` puts the ordinary break on the fourth round. The length is held honestly too: eight minutes in it is
still "Long break" with a minute left, and the toast, the pause and the return to Focus are asserted. `round16647` says the
same thing in 224 s; 10718 is the one a lane can afford."""),
  ("""| `round10718-the-long-break-comes-every-fourth-round` | nothing | ~9-10 minutes of wall clock (round 16647's row) |""",
   """| `round10718-the-long-break-comes-every-fourth-round` | nothing | 16 s since round 17142 - green, and red under both mutations of the rule |"""),
  ("""## Three guards that simulate time, and none of them can run here""",
   """## Three guards that simulate time, and one of them runs here now"""),
  ("""None of the three declares a `GUARD-BUDGET`, so a sweep gives each the 60 s default and kills it - the round13053 and 16510
shape, three times over. They need re-forming, not a bigger budget: a budget that covers nine minutes of clock is a budget no
sweep will ever give them.""",
   """None of the three declares a `GUARD-BUDGET`, so a sweep gives each the 60 s default and kills it - the round13053 and 16510
shape. They need re-forming, not a bigger budget: a budget that covers nine minutes of clock is a budget no sweep will ever
give them. Round 17142 re-formed the third one: `round10718` seeds the three finished rounds and jumps the clock instead of
replaying it, and now finishes in 16 s. The shape is proven, and the other two are waiting for the same treatment."""),
]
io.open(G, 'w', encoding='utf-8').write(SRC)
reg = io.open(REG, encoding='utf-8').read()
for old, new in EDITS:
    if new.split('\n')[0] in reg and old not in reg:
        continue
    if reg.count(old) != 1:
        sys.exit('register anchor %r appears %d times' % (old[:60], reg.count(old)))
    reg = reg.replace(old, new)
io.open(REG, 'w', encoding='utf-8').write(reg)
_dest = os.path.join(ROOT, 'scripts', 'prep-17142.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
files = ['scripts/prep-17142.py', 'tests/round10718-the-long-break-comes-every-fourth-round.browser.cjs', 'docs/guard-health.md']
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
subprocess.run([sys.executable, 'scripts/mkpatch.py', 'scripts/patch-module-17142.py', base] + files, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'fastForward' not in back or 'seeded there and the guard drives the fourth for real' not in back:
    sys.exit('carry check failed: the guard is not the re-formed one')
regb = io.open(REG, encoding='utf-8').read()
if 'Round 17142 re-formed' not in regb:
    sys.exit('carry check failed: the register does not record 17142')
print('base ' + base)
print('files ' + ' '.join(files))
print('patch scripts/patch-module-17142.py')

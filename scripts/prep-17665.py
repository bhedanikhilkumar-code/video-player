#!/usr/bin/env python3
"""Round 17665 (w12): the up-next countdown's "the next video starts" claim gets its own assertion, a reload takes the countdown with it, and the claims are named (round 17678)."""
import io, os, shutil, subprocess, sys
sys.dont_write_bytecode = True
ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
G = os.path.join(ROOT, 'tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs')
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
FILES = ['scripts/prep-17665.py', 'tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs', 'docs/guard-health.md']
MARK = 'Round 17665'
SRC = r'''// GUARD-BUDGET: 180 s - measured 37 s on a quiet box and 63, 70 and 67 s on a loaded one (2026-12-21), so the
// declaration is 2.5x the worst reading: a guard that cannot finish inside its own budget cannot be sampled, and
// the 30 s default refused this landing at 19:34 before the declaration existed.
// Round 9868 (timers lane): the up-next countdown makes a time claim - "Next in 3s: <title>" - and the card offers 3s,
// 5s, 10s and Off. The claim is checkable at four values, and none of them had been read. Measured on the tip by ending
// the playing video on the fake player and timing the bar against the next link loading:
//   3s  - bar at 0.6 s, next link at 4.2 s, labels 3, 2, 1
//   10s - bar at 0.6 s, next link at 11.0 s, labels 10 down to 4 and on
//   Off - no bar at all, next link at 0.9 s
// So the number shown is the number of seconds waited, and Off advances at once with nothing on screen. Nothing was false;
// this is the guard. What it cannot measure here: a hidden tab. Headless cannot hide one (document.hidden stays false),
// so "the countdown does not expire early in wall-clock terms while the person sees a fresh 3" is untested and said so.
// Round 12498 (w16): the guard went red on the tip and the app was right - it read the link box, which keeps what the
// person typed, while the next video had already loaded in the player frame. It now reads the frame. Measured after the
// change: 3s bar at 0.6 s, next frame at 4.2 s, labels 3, 2, 1; 5s and Off behave the same way they always did.
// Round 13139 (w2): the band under the 3s and 5s cases was measured from the first frame the bar was SEEN, so it carried
// the bar's own paint lag and one 150 ms sampling step, and a correct app read 4350 ms against a floor of 4400 on a loaded
// box. The app's own clock is the honest instrument: the countdown prints "Next in 1s" and the next link comes one second
// later. Measured on the tip from the first sample carrying that label: 3s 1050 ms, 5s 900 ms, so the window is 600-1400 ms
// either way round the app's own second - the sampling step plus room, not a number fitted to one observation.
// Run: NODE_PATH=/tmp/vp-test-tools/node_modules node tests/round9868-the-up-next-countdown-keeps-its-own-time.browser.cjs
const assert = require('node:assert/strict');
const path = require('node:path');
const harness = require('./round538-harness.cjs');
const fake = require('./fake-player-iframe.cjs');
process.chdir(path.join(__dirname, '..'));

(async () => {
  await harness(async ({ p }) => {
    // Round 12498 (w16): this guard used to wait real seconds for a countdown, which made it a fifty-second test - too
    // slow for a landing call and too slow for a sweep, and the wait was measuring the clock, not the app. The page now
    // runs on Playwright's fake clock: the app's own timers are driven in steps, so the countdown is proved at the same
    // numbers in a few seconds of wall time. The step is 150 ms, the same sampling the real-time version used.
    await p.clock.install();

    const caseOf = async (secs, steps) => {
      await p.evaluate((secs) => {
        const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        pr.upnextSecs = secs; pr.autoCont = true;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [{ id: 'dQw4w9WgXcQ', title: 'First one' }, { id: 'aqz-KE-bpKQ', title: 'Second one' }],
          favs: [], hist: [], later: [],
        }));
      }, secs);
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.clock.runFor(2500);          // the app's own boot timers, on the fake clock
      await fake.install(p);
      await p.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await p.clock.runFor(1500);
      const cmds = await fake.commands(p);
      assert.ok(cmds.some((c) => c.func === 'setVolume'), 'the app is talking to the player');

      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });

      const trace = [];
      for (let i = 1; i <= steps; i++) {
        await p.clock.runFor(150);
        trace.push(await p.evaluate((ms) => {
          const bar = document.getElementById('upnextBar'), t = document.getElementById('upnextT');
          const fr = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((x) => /youtube/.test(x)).pop() || '';
          return { ms, bar: !!(bar && !bar.hidden), label: t ? t.textContent : null, link: fr };
        }, i * 150));
      }
      const firstBar = trace.find((x) => x.bar);
      const advance = trace.find((x) => /aqz-KE/.test(x.link));
      // Round 13139 (w2): the app's own last second, not the first frame the bar was seen - see the header.
      const lastSecond = trace.find((x) => String(x.label).startsWith('Next in 1s: '));
      const labels = trace.filter((x, i, a) => i === 0 || x.label !== a[i - 1].label).map((x) => x.label).filter(Boolean);
      return { firstBar, advance, lastSecond, labels };
    };

    // 3s and 5s are waited out in full; 10s is read for its first three seconds, because the whole ten would make this
    // guard slower than the landing call that has to run it, and the shape is the same one the other two prove.
    for (const secs of [3, 5]) {
      const r = await caseOf(secs, Math.round((secs * 1000 + 2500) / 150));
      assert.ok(r.firstBar, 'the bar appears when the video ends (' + secs + 's: ' + JSON.stringify(r.labels.slice(0, 3)) + ')');
      assert.ok(String(r.firstBar.label).startsWith('Next in ' + secs + 's: '), 'the countdown starts at the number the setting names (' + secs + 's: ' + r.firstBar.label + ')');
      assert.ok(r.lastSecond, 'the countdown prints its own last second (' + secs + 's: ' + JSON.stringify(r.labels) + ')');
      // Round 17665 (w12): this read used to be the guard's only word on whether the next video starts, and it read
      // .ms straight off a trace entry that is undefined when nothing starts - so a countdown that ended and played
      // nothing left the guard as HARNESS-FAIL ("Cannot read properties of undefined"), which the fleet reads as
      // "not measured". The claim gets its own assertion first, so a broken control is a named red.
      assert.ok(r.advance, 'the next video starts when the countdown reaches zero (' + secs + 's: ' + JSON.stringify(r.labels) + ')');
      const waited = r.advance.ms - r.lastSecond.ms;
      assert.ok(waited >= 600 && waited <= 1400,
        'the next video starts about one second after the app says "Next in 1s", not more and not less (' + secs + 's: ' + waited + ' ms)');
      assert.ok(r.labels.length >= 2 && r.labels[r.labels.length - 1].startsWith('Next in 1s: '), 'and the countdown runs all the way down (' + secs + 's: ' + JSON.stringify(r.labels) + ')');
    }

    const ten = await caseOf(10, 22);
    assert.ok(ten.firstBar, '10s: the bar appears (' + JSON.stringify(ten.labels) + ')');
    assert.ok(String(ten.firstBar.label).startsWith('Next in 10s: '), '10s: and it starts at ten (' + ten.firstBar.label + ')');
    assert.equal(ten.advance, undefined, '10s: the next video has not started after three seconds (' + JSON.stringify(ten.advance) + ')');
    assert.ok(ten.labels.length >= 3 && ten.labels[1].startsWith('Next in 9s: ') && ten.labels[2].startsWith('Next in 8s: '), '10s: and it counts down one a second (' + JSON.stringify(ten.labels) + ')');

    const off = await caseOf(0, 20);
    assert.equal(off.firstBar, undefined, 'Off: no bar is ever shown (' + JSON.stringify(off.labels) + ')');
    assert.ok(off.advance && off.advance.ms < 2000, 'Off: and the next video starts at once (' + (off.advance && off.advance.ms) + ' ms)');

    // Round 17665 (w12): the countdown is a page timer, so a reload has to take it with it. A countdown that survived a
    // reload would replace a video the person never chose, at a moment they were not watching the bar.
    const reloadCase = async () => {
      await p.evaluate(() => {
        const pr = JSON.parse(localStorage.getItem('vp-prefs.v1') || '{}');
        pr.upnextSecs = 5; pr.autoCont = true;
        localStorage.setItem('vp-prefs.v1', JSON.stringify(pr));
        localStorage.setItem('vp-library.v1', JSON.stringify({
          queue: [{ id: 'dQw4w9WgXcQ', title: 'First one' }, { id: 'aqz-KE-bpKQ', title: 'Second one' }],
          favs: [], hist: [], later: [],
        }));
      });
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.clock.runFor(2500);
      await fake.install(p);
      await p.evaluate(() => {
        const inp = document.querySelector('#url, #linkInput, input[type="url"]');
        inp.value = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';
        inp.dispatchEvent(new Event('input', { bubbles: true }));
      });
      await p.locator('#loadBtn, #load, button:has-text("Load video")').first().click();
      await p.clock.runFor(1500);
      const f = fake.playerFrame(p);
      await f.evaluate(() => { try { window.parent.postMessage(JSON.stringify({ event: 'onStateChange', info: 0 }), '*'); } catch (e) {} });
      await p.clock.runFor(1200);
      const read = () => p.evaluate(() => {
        const bar = document.getElementById('upnextBar');
        const fr = [...document.querySelectorAll('iframe')].map((x) => x.src).filter((x) => /youtube/.test(x)).pop() || '';
        return { bar: !!(bar && !bar.hidden), link: fr };
      });
      const before = await read();
      await p.reload({ waitUntil: 'domcontentloaded' });
      await p.clock.runFor(2500);
      const after = await read();
      await p.clock.runFor(6000);
      const later = await read();
      return { before, after, later };
    };
    const rl = await reloadCase();
    assert.equal(rl.before.bar, true, 'the countdown is running before the reload (' + JSON.stringify(rl.before) + ')');
    assert.equal(rl.after.bar, false, 'a reload takes the countdown with it (' + JSON.stringify(rl.after) + ')');
    assert.equal(rl.later.bar, false, 'and it does not come back on its own (' + JSON.stringify(rl.later) + ')');
    assert.ok(!/aqz-KE/.test(rl.later.link), 'and nothing jumps to the queued video at the moment the countdown would have fired (' + rl.later.link + ')');

    console.log('PASS the up-next countdown keeps its own time at 3, 5 and 10 seconds, and Off shows nothing and advances at once; a reload takes the countdown with it and nothing jumps');
  });
})().catch((e) => { console.error('FAIL ' + String(e.message || e).split('\n')[0]); process.exit(1); });
'''


ROW = """
## The up-next countdown's only word on "the next video starts" was a property read

`round9868-the-up-next-countdown-keeps-its-own-time` proves the countdown keeps its own time at 3, 5 and 10 seconds and that
Off advances at once. The one claim it makes about the countdown *reaching zero* - that the next video then plays - was read
straight off a trace entry (`r.advance.ms - r.lastSecond.ms`), and that entry is `undefined` when nothing starts. So the
mutation that matters (the countdown ends and `tryNext()` is never called) did not red the guard: it crashed it with
"Cannot read properties of undefined (reading 'ms')", which the fleet reads as HARNESS-FAIL, i.e. not measured. Measured
2027-01-02: the old guard on that mutation exits 1 with that TypeError and names no claim; the repaired guard on the same
mutation exits 1 with "3s: the next video starts when the countdown reaches zero (Next in 3s/2s/1s)". Clean: PASS, both
passes, ~100 s including the new reload case.

Round 17665 also adds the reload case: the countdown is a page timer, so a reload takes it with it and nothing jumps to the
queued video at the moment it would have fired. Measured on the tip: the bar is showing before the reload, absent after it,
still absent six fake seconds later, and the queued video never starts. That side is a must-not-break: no current code path
re-arms a countdown across a reload, so no mutation short of inventing the feature can red it.
"""


def plan(base):
    print('base ' + base)
    print('files ' + ' '.join(FILES))
    print('patch scripts/patch-module-17665.py')


def git_head():
    return subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()


def base_reg(commit):
    out = subprocess.run(['git', 'show', commit + ':docs/guard-health.md'], cwd=ROOT, capture_output=True, text=True)
    return out.stdout if out.returncode == 0 else ''


if MARK in base_reg('HEAD'):
    print('this round is already on main, stopping')
    sys.exit(3)

io.open(G, 'w', encoding='utf-8').write(SRC)

try:
    reg0 = io.open(REG, encoding='utf-8').read()
except FileNotFoundError:
    reg0 = ''
if '## The up-next countdown' not in reg0:
    io.open(REG, 'w', encoding='utf-8').write(reg0.rstrip('\n') + '\n' + ROW)
_dest = os.path.join(ROOT, 'scripts', 'prep-17665.py')
if os.path.abspath(__file__) != os.path.abspath(_dest):
    shutil.copy(__file__, _dest)
base = git_head()
subprocess.run([sys.executable, '-B', 'scripts/mkpatch.py', 'scripts/patch-module-17665.py', base] + FILES, cwd=ROOT, check=True,
               stdout=subprocess.DEVNULL, env=dict(os.environ, PYTHONDONTWRITEBYTECODE='1'))
back = io.open(G, encoding='utf-8').read()
if 'Round 17665' not in back or 'reloadCase' not in back:
    sys.exit('carry check failed: the guard is not the repaired one')
if '## The up-next countdown' not in io.open(REG, encoding='utf-8').read():
    sys.exit('carry check failed: the register does not record the repair')
plan(base)

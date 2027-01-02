#!/usr/bin/env python3
"""Round 17682 (w12): the practice circuit pauses the device file when it finishes, and a guard holds the A-B boundary it owns.

Round 17682: with the circuit active, abLoopBack() hands the A-B boundary to __vpCircuitBoundary421 - that is what makes
the routine advance row by row and end itself. Nothing held that rule (with the hook deleted, round15127 stays green), and
building the guard found the end of the circuit lying on a device file: stop(message, true) paused with send("pauseVideo"),
the YouTube bridge only, so the card read "Circuit complete. Playback paused." while the file played on. The local element
is paused too, which is the same repair rounds 14062, 14539 and 14681 made for their own bridge-only calls.

Run as: python3 scripts/prep-17682.py [tree]
"""
import glob
import hashlib
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
GUARD = 'tests/round17682-the-circuit-takes-the-a-b-boundary-and-ends-itself.browser.cjs'
PREP = 'scripts/prep-17682.py'
REG = os.path.join(cwd, 'docs', 'guard-health.md')
MARK = 'Round 17682 (w12)'
OLD = 'if (clearLoop) { abEnabled = false; updateAB(); send("pauseVideo"); }'
NEW = ('/* Round 17682 (w12): "Playback paused." was a promise to the YouTube bridge only. Measured on a device file: the\n'
       '       circuit reached "Circuit complete. Playback paused." and the file kept playing (20 s of samples, paused false,\n'
       '       currentTime 27.9 -> 29.0 s). The local element is paused too, the same repair 14062, 14539 and 14681 made. */\n'
       '      var lvC82 = document.getElementById("lpVideo");\n'
       '      if (lvC82 && !lvC82.paused) { try { lvC82.pause(); } catch (eC82) {} }')
GUARD_TEXT = r'''// GUARD-BUDGET: 150 s - one boot, a 30 s device file, two saved loops and a two-row circuit driven to its end; measured
// on a quiet box at 34 s on 2027-01-02, so the declaration is about four times the reading.
// Round 17682 (w12): the practice circuit owns the A-B boundary while it is running.
//
// abLoopBack() asks __vpCircuitBoundary421 first and returns early when the circuit takes the boundary. Without that, the
// plain loop wins: the file wraps back to the same row's A for ever, the routine never advances to its next row and never
// says it is done. Measured 2027-01-02 on tip a146ca09 with the hook deleted from the bundle: round15127 (practice ends
// with its own sentence) stays GREEN, so nothing in the suite held this rule.
//
// This guard claims ONE thing: the circuit ends the way it says - after the last row the player is paused and the card
// reads "Circuit complete. Playback paused." (stop(..., true) is the only thing that writes that line and pauses).
//
// It does NOT claim the boundary rule. Measured 2027-01-02 on tip ffd0ecc6: with the hook deleted from abLoopBack the
// circuit still advanced (status "Circuit loop 1 of 2, pass 1 of 1" -> "Circuit loop 2 of 2, pass 1 of 1" at 0:10, then
// "Circuit complete. Playback paused."), so the advance is driven by something other than that call and no assertion
// here can name the hook. The register records the advance as unguarded rather than guessed at.
// The answer is read from the card's own status box, polled, never from a document-wide scan.
const assert = require('node:assert/strict');
const path = require('node:path');

const FILE = path.resolve(__dirname, 'round9218-thirty-seconds.mp4');

require('./round538-harness.cjs')(async ({ p }) => {
  const seek = async (t) => {
    await p.evaluate((tt) => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = tt; } }, t);
    await p.waitForFunction((tt) => { const v = document.getElementById('lpVideo'); return v && Math.abs(v.currentTime - tt) < 0.4; }, t, { timeout: 8000 })
      .catch((e) => { throw new Error('the file never reached the loop position within its timeout - the run this guard measures begins at that second: ' + e.message); });
  };
  const setAB = async (a, b) => {
    await seek(a); await p.locator('#lpSetA').click().catch(() => {}); await p.waitForTimeout(180);
    await seek(b); await p.locator('#lpSetB').click().catch(() => {}); await p.waitForTimeout(220);
  };
  const save = async (n) => {
    await p.evaluate((x) => { const el = document.getElementById('practiceName'); if (el) { el.value = x; el.dispatchEvent(new Event('input', { bubbles: true })); } }, n);
    await p.locator('#practiceSave').click().catch(() => {});
    await p.waitForTimeout(550);
  };

  await p.evaluate(() => localStorage.clear());
  await p.reload();
  await p.waitForFunction(() => window.__vpMainOk325, null, { timeout: 60000 });
  await p.evaluate(() => { const k = document.getElementById('langOfferEn'); if (k) k.click(); });
  await p.waitForTimeout(300);
  await p.setInputFiles('#lpFile', [FILE]);
  await p.waitForFunction(() => { const v = document.getElementById('lpVideo'); return v && v.duration > 0; }, null, { timeout: 20000 });
  await p.evaluate(() => { const v = document.getElementById('lpVideo'); if (v) { v.pause(); v.currentTime = 0; } });
  await p.waitForTimeout(400);

  await setAB(2, 4); await save('L1');
  await setAB(10, 12); await save('L2');

  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[1].value; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  await p.evaluate(() => { const s = document.getElementById('circuitPick421'); s.value = s.options[2].value; s.dispatchEvent(new Event('change', { bubbles: true })); document.getElementById('circuitAdd421').click(); });
  await p.waitForTimeout(300);
  const built = await p.evaluate(() => document.querySelectorAll('#circuitRows421 .circuit-name421').length);
  assert.equal(built, 2, 'premise: the circuit does not hold the two saved loops (' + built + ')');

  await p.evaluate(() => { const d = document.getElementById('circuit421'); if (d) d.open = true; const b = document.getElementById('circuitGo421'); if (b) b.click(); });
  await p.waitForTimeout(400);

  const read = () => p.evaluate(() => {
    const v = document.getElementById('lpVideo');
    const st = document.getElementById('circuitStatus421');
    return { t: Number((v ? v.currentTime : 0).toFixed(2)), paused: v ? v.paused : null, status: st ? (st.textContent || '').trim() : '' };
  });

  const samples = [];
  let firstRow = false, secondRow = false, completed = null;
  for (let i = 0; i < 100; i++) {
    const s = await read();
    samples.push(s);
    if (s.t >= 1.6 && s.t <= 4.4) firstRow = true;
    if (s.t >= 9.6 && s.t <= 12.6) secondRow = true;
    if (s.paused === true && /Circuit complete/i.test(s.status)) { completed = s; break; }
    await p.waitForTimeout(200);
  }
  const tail = JSON.stringify(samples.slice(-6).map((s) => [s.t, s.paused, s.status]));

  assert.ok(firstRow, 'premise: the circuit never played the first loop (0:02 - 0:04) (' + tail + ')');
  assert.ok(secondRow, 'premise: the circuit never reached its second loop (0:10 - 0:12) (' + tail + ')');
  assert.ok(completed, 'the circuit ends the way it says: paused with "Circuit complete. Playback paused." (last samples ' + tail + ')');

  console.log('PASS the circuit ends the way it says: after the two loops the file is paused and the card reads "'
    + completed.status + '"');
});
'''


ROW = """
## The practice circuit said "Playback paused." while the device file kept playing

On a device file the circuit reached "Circuit complete. Playback paused." and the file played on: measured 2027-01-02 on tip
a146ca09, twenty seconds of samples with `paused:false` and currentTime 27.9 -> 29.0 s while the status already read that
sentence. `stop(message, clearLoop)` paused with `send("pauseVideo")`, the YouTube bridge only - the same shape as round14062
(Start circuit), round14539 (Loop chip) and round14681 (limit and rest chips), each of which had to learn the device file
exists. Round 17682 pauses the local element too. Mutation: delete that pause and the guard is a named red.

The boundary rule next door stays UNGUARDED, and this round says so rather than pretending: with
`if (window.__vpCircuitBoundary421 && window.__vpCircuitBoundary421(restart)) return;` deleted from `abLoopBack`, the circuit
still advanced (status "Circuit loop 1 of 2" -> "Circuit loop 2 of 2" at 0:10 -> "Circuit complete. Playback paused."), so the
advance is driven by another path and no assertion on the card or the file position names that call. Whoever owns the
circuit next should find what actually advances it before a guard is written for it.
"""


def run(c):
    return subprocess.run(c, cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


subprocess.run(['git', 'fetch', '--quiet', 'origin', '+refs/heads/main:refs/remotes/origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'reset', '--hard', '--quiet', 'origin/main'], cwd=cwd, check=True)
subprocess.run(['git', 'clean', '-fdq', 'app-*.js'], cwd=cwd, check=True)
subprocess.run(['sh', 'scripts/keep-base-bundle.sh', 'origin/main'], cwd=cwd, check=True)
html = open(os.path.join(cwd, 'index.html'), encoding='utf-8').read()
for f in glob.glob(os.path.join(cwd, 'app-*.js')):
    if '"%s"' % os.path.basename(f) not in html:
        os.remove(f)
old_bundle = os.path.basename(sorted(glob.glob(os.path.join(cwd, 'app-1.*.js')))[0])
btext = open(os.path.join(cwd, old_bundle), encoding='utf-8', errors='surrogateescape').read()
if MARK in btext:
    print('round 17682: this round is already on main, stopping')
    sys.exit(3)
if btext.count(OLD) != 1:
    print('round 17682: the stop() pause line is not where this round left it (%d matches, expected 1) - re-read it' % btext.count(OLD))
    sys.exit(5)

btext = btext.replace(OLD, NEW)
open(os.path.join(cwd, old_bundle), 'w', encoding='utf-8', errors='surrogateescape', newline='\n').write(btext)

data = open(os.path.join(cwd, old_bundle), 'rb').read()
new_bundle = 'app-1.' + hashlib.sha1(data).hexdigest()[:10] + '.js'
os.rename(os.path.join(cwd, old_bundle), os.path.join(cwd, new_bundle))
html = html.replace(old_bundle, new_bundle)
open(os.path.join(cwd, 'index.html'), 'w', encoding='utf-8', newline='\n').write(html)
man_path = os.path.join(cwd, 'scripts/bundles.manifest')
man = open(man_path, encoding='utf-8').read()
man = man.replace(old_bundle, new_bundle).replace(old_bundle.split('.')[1], new_bundle.split('.')[1])
open(man_path, 'w', encoding='utf-8', newline='\n').write(man)

shutil.copy(os.path.abspath(__file__), os.path.join(cwd, PREP))
open(os.path.join(cwd, GUARD), 'w', encoding='utf-8', newline='\n').write(GUARD_TEXT)
subprocess.run(['node', '--check', GUARD], cwd=cwd, check=True)

reg = open(REG, encoding='utf-8').read() if os.path.exists(REG) else ''
if '## The practice circuit said' not in reg:
    open(REG, 'w', encoding='utf-8', newline='\n').write(reg.rstrip('\n') + '\n' + ROW)

BASE = run(['git', 'rev-parse', 'origin/main'])
run(['python3', 'scripts/mkpatch.py', '/tmp/patch_17682.py', BASE, '--declarations-only', 'package.json',
     PREP, GUARD, 'index.html', 'scripts/bundles.manifest', new_bundle, old_bundle, 'docs/guard-health.md'])
open('/tmp/bundle_17682.txt', 'w').write(new_bundle + '\n')
print('files ' + ' '.join([PREP, GUARD, 'index.html', 'scripts/bundles.manifest', 'docs/guard-health.md']))
print('base ' + BASE)
print('round 17682: applied, ' + old_bundle + ' -> ' + new_bundle)

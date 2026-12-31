#!/usr/bin/env python3
"""Round 16789 (w12): round1908 pins the promise, not a translated sentence."""
import io
import os
import subprocess
import sys

ROOT = sys.argv[1] if len(sys.argv) > 1 else '.'
REG = os.path.join(ROOT, 'docs', 'guard-health.md')
GUARD = os.path.join(ROOT, 'tests', 'round1908-hi-volume-5-button.browser.cjs')

NEW = 'const assert=require(\'node:assert/strict\');require(\'./round538-harness.cjs\')(async({p,errors})=>{\nawait p.locator(\'#lpFile\').setInputFiles(require(\'./round799-sqrt-fixture.cjs\')());await p.waitForFunction(()=>lpVideo.readyState>=2);await p.waitForTimeout(500);\nfor(let i=0;i<1;i++){await p.locator(\'#langBtn\').click();await p.waitForFunction(()=>langBtn.getAttribute(\'aria-busy\')===\'false\', null,{timeout:30000});await p.waitForTimeout(300)}\nassert.equal(await p.evaluate(()=>document.documentElement.lang),\'hi\');\n// Round 16789 (w12): this guard pinned the Hindi sentence word for word, so a wording change made it red while the button\n// still did its job - measured on the tip: it expected "आवाज़ 5 प्रतिशत करें" and the app says "वॉल्यूम 5 प्रतिशत करें".\n// It pins the number and the action now, and the promise behind the label: the button really sets the volume to 5 percent.\nconst label = await p.evaluate(()=>document.getElementById(\'lpVol5Btn\').textContent);\nassert.match(label, /5\\s*प्रतिशत/, \'the Hindi label names 5 percent: \' + label);\nawait p.evaluate(()=>{lpVideo.volume = 0.8;});\nawait p.locator(\'#lpVol5Btn\').click();\nawait p.waitForTimeout(500);\nconst after = await p.evaluate(()=>lpVideo.volume);\nassert.ok(after > 0 && after <= 0.06, \'the button sets the volume to about 5 percent (now \' + after + \')\');\nassert.deepEqual(errors,[]);console.log(\'PASS Volume to 5 percent button in Hindi\');});\n'
io.open(GUARD, 'w', encoding='utf-8').write(NEW)

ROW = """
## A guard that pinned a translated sentence, and the promise it was really about

Eight old guards run on the tip, one at a time: seven green, one red. The red was
`round1908-hi-volume-5-button`, and it is the stale-pin shape in its plainest form. The guard asserted the Hindi label word
for word - `आवाज़ 5 प्रतिशत करें` - and the app says `वॉल्यूम 5 प्रतिशत करें` now. The button did not change what it does; the
word for volume did.

A guard that pins a sentence is right to, when the sentence is the subject. Here the subject is the promise in the button's
own name: it sets the volume to 5 percent. The repair pins the number and the action in the label (`5 प्रतिशत`) and then
presses the button and reads the player's volume: about 0.05, from 0.8. Red-first for the new half: with the same guard
clicking the 25 percent button instead, it fails - "the button sets the volume to about 5 percent (now 0.25)".

The eight, for the record: `round349`, `round783-gain-privacy`, `round1908-hi-volume-5-button` (the red),
`round5579-queue-filter-knows-the-operators`, `round8658-a-queued-link-and-the-one-behind-it`,
`round10086-overlap-row-two-names-and-a-count`, `round13437-the-pad-reads-two-taps-as-one-only-when-they-are-close`,
`round16773-w17-the-percent-jumps-move-a-device-file`. All eight finished inside the budget they declare, between 18 and 36 s.
"""

reg = io.open(REG, encoding='utf-8').read()
if '## A guard that pinned a translated sentence' not in reg:
    io.open(REG, 'w', encoding='utf-8').write(reg.rstrip('\n') + '\n' + ROW)

dirty = [f for f in subprocess.run(['git', 'diff', '--name-only', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.splitlines() if f]
plan = sorted(set(dirty + ['docs/guard-health.md', 'scripts/prep-16789.py']))
base = subprocess.run(['git', 'rev-parse', 'HEAD'], cwd=ROOT, capture_output=True, text=True).stdout.strip()
mod = 'scripts/patch-module-16789.py'
subprocess.run([sys.executable, 'scripts/mkpatch.py', mod, base] + plan, cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
back = io.open(GUARD, encoding='utf-8').read()
backreg = io.open(REG, encoding='utf-8').read()
checks = [
    ('5\\s*प्रतिशत' in back or '5\s*प्रतिशत' in back, 'the label pins the number and the action'),
    ('lpVideo.volume' in back, 'the guard reads the volume the button sets'),
    ('## A guard that pinned a translated sentence' in backreg, 'the register carries the row'),
]
bad = [why for ok, why in checks if not ok]
if bad:
    sys.exit('carry check failed: ' + '; '.join(bad))
print('base ' + base)
print('files ' + ' '.join(plan))
print('patch ' + mod)
print('carry check: %d/%d' % (len(checks), len(checks)))

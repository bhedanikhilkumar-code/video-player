#!/usr/bin/env python3
"""Round 13305: the Hindi seek-toast guard drives buttons that can actually seek.

tests/round3290-seek-toast-lang.browser.cjs clicks the local player's back-30 button and expects the toast to read
"30 सेकंड पीछे". Measured on main: the fixture sits at 0, where the app answers "पहले से शुरू पर हैं" (already at the
start) instead of confirming a seek, so the guard read that sentence and looked like a wording change. Two more of its
three assertions read the previous toast because they slept a fixed 200 ms instead of waiting for the sentence. The
repair positions the file where the button can act and waits for the sentence each click produces. No version and no tag:
this repairs a guard and adds nothing a person can use.
"""
import os
import re
import sys

GUARD = 'tests/round3290-seek-toast-lang.browser.cjs'
src = open(GUARD, encoding='utf-8').read()

OLD1 = ("    await page.locator('#lpBack30Btn').click();\n"
        "    await page.waitForTimeout(200);\n"
        "    assert.match(await toastText(), /^30 सेकंड पीछे/); // FAILS without the fix (raw \"Back 30 seconds\")")
NEW1 = ("    // Round 13305: the fixture used to sit at 0, where \"back 30 seconds\" is clamped and the app says it is already at the\n"
        "    // start instead of confirming the seek - so this guard read that sentence and called it a wording change. It seeks to\n"
        "    // 60 first, so the button it is testing does what its name says.\n"
        "    await page.evaluate(() => { lpVideo.currentTime = 60; });\n"
        "    await page.waitForTimeout(200);\n"
        "    await page.locator('#lpBack30Btn').click();\n"
        "    // Round 13305: a fixed 200 ms read the previous toast when the seek took longer than the sleep. Wait for the\n"
        "    // sentence the click is supposed to produce instead of for a duration.\n"
        "    await page.waitForFunction(() => /^30 सेकंड पीछे/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 5000 }); // FAILS without the fix (raw \"Back 30 seconds\")")
if src.count(OLD1) != 1:
    sys.exit('apply: the back-30 block is not where round 13305 expects it (%d)' % src.count(OLD1))
src = src.replace(OLD1, NEW1)

OLD2 = ("    await page.locator('#lpFwd5Btn').click();\n"
        "    await page.waitForTimeout(200);\n"
        "    assert.match(await toastText(), /^5 सेकंड आगे/); // FAILS without the fix (raw \"Forward 5 seconds\")")
NEW2 = ("    await page.locator('#lpFwd5Btn').click();\n"
        "    await page.waitForFunction(() => /^5 सेकंड आगे/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 5000 }); // FAILS without the fix (raw \"Forward 5 seconds\")")
if src.count(OLD2) != 1:
    sys.exit('apply: the forward-5 block is not where round 13305 expects it (%d)' % src.count(OLD2))
src = src.replace(OLD2, NEW2)

OLD3 = ("    await page.locator('#lpFwd10Btn').click();\n"
        "    await page.waitForTimeout(200);\n"
        "    assert.match(await toastText(), /^10 सेकंड आगे/);")
NEW3 = ("    // Round 13305: the fixture is two seconds long, so the forward-5 lands at the end and the next forward cannot move -\n"
        "    // the app then has no seek to confirm. Back to the start first, so each button is tested where it can act.\n"
        "    await page.evaluate(() => { lpVideo.currentTime = 0; });\n"
        "    await page.waitForTimeout(200);\n"
        "    await page.locator('#lpFwd10Btn').click();\n"
        "    await page.waitForFunction(() => /^10 सेकंड आगे/.test((document.getElementById('vpToast') || {}).textContent || ''), null, { timeout: 5000 });")
if src.count(OLD3) != 1:
    sys.exit('apply: the forward-10 block is not where round 13305 expects it (%d)' % src.count(OLD3))
src = src.replace(OLD3, NEW3)
open(GUARD, 'w', encoding='utf-8').write(src)

# No version: this round repairs a guard and adds nothing a person can use, so package.json is not in its file list and the
# round merges at the base's version, with no tag. The check below is the guard against someone adding it by accident.
pkg = open('package.json', encoding='utf-8').read()
if '"version"' not in pkg:
    sys.exit('apply: package.json has no version line, so this is not the tree it expects')

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13305 (downloader lane): the seek-toast guard drives buttons that can seek'
NOTE_TEXT = NOTE_HEAD + """

tests/round3290-seek-toast-lang.browser.cjs asserts that the local player's seek buttons toast in the reader's language.
It failed on main, and the failure looked like a wording change: the toast read "पहले से शुरू पर हैं" where the guard wanted
"30 सेकंड पीछे". The sentence was not the problem. The fixture sat at 0, so "back 30 seconds" had nowhere to go and the app
answered that it was already at the start - the guard was reading a true sentence about a different action and calling it a
translation defect.

Two more of its assertions read the previous toast, because they slept a fixed 200 ms and the seek sometimes took longer.
The repair positions the file where the button can act (60 s for the back-30, back to 0 before the forward-10, since the
fixture is two seconds long) and waits for the sentence each click produces rather than for a duration. That is the same
rule as the sample's: a guard that measures a duration is measuring the box, not the app.

No version and no tag: this repairs a guard and adds nothing a person can use.
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
row = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
mm = row.search(idx)
if not mm:
    sys.exit('apply: the downloader row is not where round 13305 expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13305: the seek-toast guard drives buttons that can seek')

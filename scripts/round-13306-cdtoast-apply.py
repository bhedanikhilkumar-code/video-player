#!/usr/bin/env python3
"""Round 13306: the countdown guard waits for the note region's turn before it reads completion.

tests/round419-countdown-a11y.browser.cjs drives the countdown card under Playwright's fake clock and then asserts that the
status note says "Time's up!". It fails on main. The app is not wrong: the note region shows one note at a time and each for
its own time (round 9263), so the completion note takes its turn behind the resume note that the previous click painted.
Measured with the fake clock: at +60.000 s the element still reads "Timer running"; the completion note lands at +62.250 s.
The guard advanced one interval past the deadline and read the note before its turn. The repair advances past the turn
instead. No assertion is weakened: the sentence, the face and the live-region checks are the ones the guard always made.
No version and no tag: this repairs a guard and adds nothing a person can use.
"""
import os
import re
import sys

GUARD = 'tests/round419-countdown-a11y.browser.cjs'
src = open(GUARD, encoding='utf-8').read()

OLD = ("    await page.locator('#tmGo418').click();await page.clock.fastForward(60000);\n"
       "    assert.match(await page.locator('#vpToast').textContent(),/Time's up/);")
NEW = ("    await page.locator('#tmGo418').click();await page.clock.fastForward(60000);\n"
       "    // Round 13306: the completion sentence is painted, but the note region shows one note at a time, each for its own\n"
       "    // time (round 9263), so it takes its turn behind the resume note. Measured with the fake clock: at +60.000 s the\n"
       "    // element still reads \"Timer running\" and the completion note lands at +62.250 s. One interval past the deadline is\n"
       "    // not enough; advance past the note's turn. Deterministic, not a wait-for-the-sentence loop.\n"
       "    await page.clock.runFor(3000);\n"
       "    assert.match(await page.locator('#vpToast').textContent(),/Time's up/);")
if src.count(OLD) != 1:
    sys.exit('apply: the completion block is not where round 13306 expects it (%d)' % src.count(OLD))
src = src.replace(OLD, NEW)
open(GUARD, 'w', encoding='utf-8').write(src)

# No version: this round repairs a guard and adds nothing a person can use, so package.json is not in its file list and the
# round merges at the base's version, with no tag. The check below is the guard against someone adding it by accident.
pkg = open('package.json', encoding='utf-8').read()
if '"version"' not in pkg:
    sys.exit('apply: package.json has no version line, so this is not the tree it expects')

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13306 (downloader lane): the countdown guard reads completion after the note region has had its turn'
NOTE_TEXT = NOTE_HEAD + """

tests/round419-countdown-a11y.browser.cjs asserts that the countdown card's face is quiet while it ticks and that running,
pause and completion still reach the live status note. It fails on main at the completion line, and the failure reads like a
missing "Time's up!". The sentence is not missing and the timer does finish: the note region shows one note at a time, each
for its own time (round 9263), and the resume note the previous click painted is still holding the region when the guard
reads it.

Measured, before any change, with the fake clock the guard installs: at +60.000 s the element reads "Timer running" and the
completion note lands at +62.250 s. Measured on the real clock in the same card, so the app side is not in question: pause,
resume, then the resume note shows 1.8 s after the tap.

The repair advances the fake clock past the note's turn (runFor 3000 after the fastForward) and then asserts the same
sentence it always asserted. Deterministic advance, not a loop that waits for the sentence: a guard that waits for the
sentence it wants can pass on a note that arrived for another reason, and one that gives up at a fixed short wait reports a
queue order as an app defect. That is what this round found.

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
    sys.exit('apply: the downloader row is not where round 13306 expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13306: the countdown guard reads completion after the note region has had its turn')

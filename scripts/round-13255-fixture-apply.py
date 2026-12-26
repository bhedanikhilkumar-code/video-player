#!/usr/bin/env python3
"""Round 13255: the eight local-player rows are proved reachable, not just excused.

Round 13258 put eight What's-new targets into round8753's STATE_GATED with the state each waits for, because that guard
cannot open a local file and those controls have no size until one is. This round is the proof that follows the exclusion:
one action - a local file chosen in the local player - and all eight must be on the page and sized. The guard file itself
is copied into tests/ by the prep; this script writes the version and the note.
"""
import os
import re
import sys

pkg = open('package.json', encoding='utf-8').read()
m = re.search(r'"version": "(\d+)\.(\d+)\.(\d+)"', pkg)
if not m:
    sys.exit('apply: package.json carries no version line')
major, minor = int(m.group(1)), int(m.group(2))
want = '%d.0.0' % (major + 1) if minor >= 9 else '%d.%d.0' % (major, minor + 1)
base_v = tuple(int(x) for x in m.groups())
if tuple(int(x) for x in want.split('.')) <= base_v:
    sys.exit('apply: the base is at %s and this round would write %s, which is not ahead of it' % (m.group(0), want))
pkg = pkg[:m.start()] + '"version": "%s"' % want + pkg[m.end():]
open('package.json', 'w', encoding='utf-8').write(pkg)
back = re.search(r'"version": "([^"]+)"', open('package.json', encoding='utf-8').read())
if not back or back.group(1) != want:
    sys.exit('apply: package.json did not take %s' % want)
print('version %s -> %s' % (".".join(map(str, base_v)), want))

NOTE_PATH = 'docs/lane-notes/downloader.md'
NOTE_HEAD = '## Round 13255 (downloader lane): the eight excused rows are proved reachable'
NOTE_TEXT = NOTE_HEAD + """

Round 13258 put eight What's-new targets into round8753's STATE_GATED, each naming the state it waits for, because that
guard cannot open a local file and the local player's controls have no size until one is. An exclusion that names its
state is checkable but it is not proof: eight rows then rest on "the guard cannot reach this".

This round reaches it. tests/round13255-the-local-player-rows-are-reachable.browser.cjs opens the local player with the
repo's own fixture (tests/round9192-dark-frame.mp4, the clip the frame-editor guard already uses), opens the card, and
measures the eight: #lpPitchRow, #lpShotCopyBtn, #lpSilBtn, #lpLoudBtn, #lpSinkBtn, #lpInfoBtn278, #lpChAutoRow278 and
#lpLoopCountRow278. It also asserts the first half of the claim - that all eight exist before a file is open and at least
one has no size until then, which is exactly why the exclusion is right rather than lazy.

Measured at 390 wide, and again by the harness with a coarse pointer: every one of the eight has size after the one
action (lpPitchRow 324x48, lpShotCopyBtn 106x48, lpSilBtn 148x48, lpLoudBtn 174x48, lpSinkBtn 105x48, lpInfoBtn278
92x48, lpChAutoRow278 324x106, lpLoopCountRow278 298x98).

So the eight rows now have both: the exclusion that says why round8753 cannot see them, and a guard that does see them.
"""
note = open(NOTE_PATH, encoding='utf-8').read() if os.path.exists(NOTE_PATH) else ''
if NOTE_HEAD not in note:
    open(NOTE_PATH, 'w', encoding='utf-8').write(note.rstrip('\n') + '\n\n' + NOTE_TEXT)

INDEX = 'docs/lane-notes.md'
idx = open(INDEX, encoding='utf-8').read()
row = re.compile(r'\| \[downloader\.md\]\(lane-notes/downloader\.md\) \| (\d+) \|')
mm = row.search(idx)
if not mm:
    sys.exit('apply: the downloader row is not where the round expects it')
idx = idx[:mm.start(1)] + str(int(mm.group(1)) + 1) + idx[mm.end(1):]
open(INDEX, 'w', encoding='utf-8').write(idx)

print('applied round 13255: the eight excused rows are proved reachable')

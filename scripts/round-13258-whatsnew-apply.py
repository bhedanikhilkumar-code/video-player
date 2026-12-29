#!/usr/bin/env python3
"""Round 13258: the What's-new guard names the state that gates the local player's controls.

tests/round8753-whats-new-rows-point-at-real-controls.browser.cjs asserts that every What's new row points at a control a
person can reach, measured as "found on the page and not zero-sized". Eight targets fail: #lpPitchRow, #lpShotCopyBtn,
#lpSilBtn, #lpLoudBtn, #lpSinkBtn, #lpInfoBtn278, #lpChAutoRow278 and #lpLoopCountRow278. Every one of them is a control
of the local player, which has no size until a local file is open - a state this guard cannot reach, because it has no
file to open. The guard already has the mechanism for that: STATE_GATED, a map of selector to the state it waits for. The
repair puts the eight in it, each naming its state, rather than weakening the size rule. The follow-up round drives the
local player with a fixture and measures them for real, so the exclusion is not the only thing asserting them.
"""
import os
import re
import sys

GUARD = 'tests/round8753-whats-new-rows-point-at-real-controls.browser.cjs'
src = open(GUARD, encoding='utf-8').read()

ANCHOR = "  '#unwLater280': 'unwatched badges only appear on a Watch later list with unwatched videos in it'\n};"
ADDED = ("  '#unwLater280': 'unwatched badges only appear on a Watch later list with unwatched videos in it',\n"
         "  // Round 13258: the local player's controls are the eight rows whose promise this guard cannot check by opening a\n"
         "  // panel - the panel is the local player, and it has no size until a local file is open, which this guard has no\n"
         "  // file to do. Each names the state it waits for, so the exclusion is a claim a reader can check, and the round\n"
         "  // that follows this one drives the local player with a fixture and measures all eight for real.\n"
         "  '#lpPitchRow': 'voice pitch is a local player row, and the local player is empty until a local file is open',\n"
         "  '#lpShotCopyBtn': 'copy frame is a local player control, and the local player is empty until a local file is open',\n"
         "  '#lpSilBtn': 'skip silence is a local player control, and the local player is empty until a local file is open',\n"
         "  '#lpLoudBtn': 'loudness match is a local player control, and the local player is empty until a local file is open',\n"
         "  '#lpSinkBtn': 'choosing the speaker is a local player control, and the local player is empty until a local file is open',\n"
         "  '#lpInfoBtn278': 'file info is a local player control, and the local player is empty until a local file is open',\n"
         "  '#lpChAutoRow278': 'auto chapters is a local player row, and the local player is empty until a local file is open',\n"
         "  '#lpLoopCountRow278': 'the practice loop repeat count is a local player row, and the local player is empty until a local file is open'\n"
         "};")
if src.count(ANCHOR) != 1:
    sys.exit('apply: STATE_GATED is not where the round expects it (%d)' % src.count(ANCHOR))
src = src.replace(ANCHOR, ADDED)
open(GUARD, 'w', encoding='utf-8').write(src)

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
NOTE_HEAD = '## Round 13258 (downloader lane): the eight What\'s-new rows whose state the guard cannot reach'
NOTE_TEXT = NOTE_HEAD + """

tests/round8753-whats-new-rows-point-at-real-controls.browser.cjs asserts that every What's new row points at a control a
person can reach - found on the page and not zero-sized. Eight targets fail: #lpPitchRow, #lpShotCopyBtn, #lpSilBtn,
#lpLoudBtn, #lpSinkBtn, #lpInfoBtn278, #lpChAutoRow278, #lpLoopCountRow278. All eight are the local player's controls,
which have no size until a local file is open, and that is a state the guard cannot reach: it has no file to open.

The guard already carries the mechanism - STATE_GATED, selector to the state it waits for - so the repair adds the eight
with their state named, rather than weakening the size rule or scoping it per surface. The rule that survives is still "a
person can see this after one action"; what changed is that the action is named and, for these eight, is not one this
guard can take.

That is honest but incomplete, and it is recorded here as such: eight rows now rest on an exclusion. The round that
follows drives the local player with a fixture file and measures all eight for real, so the exclusion stops being the only
thing asserting them.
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

print('applied round 13258: the eight local-player rows name their state')

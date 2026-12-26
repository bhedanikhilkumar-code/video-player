#!/usr/bin/env python3
"""Round 14223 (w29): the stub player reads the start= the app puts in its embed address.

Opening `?v=dQw4w9WgXcQ&from=90` and sampling the app's own clock for fifteen seconds read 0:09, 0:12, 0:14, 0:17, 0:19,
0:22 - the video played from the beginning. The app was not at fault: it puts the moment in the embed address
(`if (startSec != null) clip += "&start=" + startSec`), and the stub player read no address at all, so it answered 0
however the page asked. A guard written on that answer would have reported a defect in the app that does not exist.

This is a tooling round: the stub learns the address, and a guard pins the claim it now makes measurable.
"""
import io
import os
import re

N = '14223'
NOTE = 'docs/lane-notes/w29.md'
INDEX = 'docs/lane-notes.md'
ROW = '| [w29.md](lane-notes/w29.md) | %d | Copy and share: what the app says about a copy or a share has to be true of the clipboard and the sheet, not of the attempt. |\n'

SECTION = '''
## Round 14223 (w29): the stub player read no address, so every "opens at 0:05" claim was unmeasurable

Opening `?v=dQw4w9WgXcQ&from=90` and sampling the app's own clock for fifteen seconds read 0:09, 0:12, 0:14, 0:17, 0:19,
0:22 - the video played from the beginning. The app was not at fault: it puts the moment in the embed address
(`if (startSec != null) clip += "&start=" + startSec`), and `tests/yt-stub9886.cjs` read no address at all, so it answered
0 however the page asked. A guard written on that answer would have reported a defect in the app that does not exist.

The stub now starts at the `start=` in its own address, and the guard
`tests/round14223-a-deep-link-start-is-measured.browser.cjs` pins both directions: a `?from=90` link opens at 1:30 on the
app's own clock, and a page opened with no `from=` starts at the beginning, so the first phase cannot pass by the stub
always starting late.

The trap this round paid for, and the one to remember when writing a receiver-side guard: playwright matches routes in
reverse registration order, so a `**/*` catch-all registered AFTER the stub's youtube routes aborts the stub's own requests
and the player never mounts. The page then reads "0:00 / 0:00" and every claim about a moment looks broken. The catch-all
goes first.
'''

OLD = '  var t = 0, dur = 600;'
NEW = '''  // Round 14223 (w29): the app puts the moment it should open at in this address (?start=90), the way the real player is
  // asked. The stub read no address at all, so every "opens at 0:05" claim answered 0 here and looked broken.
  var startParam = Number(new URLSearchParams(location.search).get('start'));
  var t = isFinite(startParam) && startParam > 0 ? startParam : 0, dur = 600;'''


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


if __name__ == '__main__':
    stub = 'tests/yt-stub9886.cjs'
    s = read(stub)
    if OLD in s and NEW not in s:
        write(stub, s.replace(OLD, NEW, 1))
    elif NEW not in s:
        raise SystemExit('round 14223: %s carries neither the old line nor the new one' % stub)
    # The prep runs twice - once for the lane and once inside the landing lock - and a reset takes an appended section
    # away with the tree, so the section is written when the note does not already carry it. The row's count is the
    # note's own "## " headings, counted from the file on disk, so the two numbers cannot disagree.
    note = read(NOTE) if os.path.exists(NOTE) else ''
    heading = [l for l in SECTION.splitlines() if l.startswith('## ')][0]
    if heading not in note:
        note = note + SECTION
        write(NOTE, note)
    sections = len(re.findall(r'(?m)^## ', note))
    if not sections:
        raise SystemExit('round 14223: %s is missing or carries no section' % NOTE)
    row = ROW % sections
    index = read(INDEX)
    have = re.search(r'^\| \[w29\.md\]\(lane-notes/[^)]+\) \| (\d+) \|', index, re.M)
    if have is None:
        lines = index.splitlines(True)
        last = max(i for i, l in enumerate(lines) if l.startswith('| ['))
        lines.insert(last + 1, row)
        write(INDEX, ''.join(lines))
    elif int(have.group(1)) != sections:
        write(INDEX, index[:have.start(1)] + str(sections) + index[have.end(1):])
    print('round 14223: the stub reads start=; the note carries %d section(s) and the row states %d' % (sections, sections))

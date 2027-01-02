#!/usr/bin/env python3
"""Round 17766 (w16, test-only): the landscape mini dock keeps its video, and the measurement behind that decision.

The question this round closes: at 568x320 the landscape mini dock takes 224 of 320 (70%) and leaves the page 80px. A
round that wanted the page more room would take it from the video, so the four shapes were measured first, one boot each,
by injecting the CSS and reading the boxes (probe: /tmp/fullrepo/probe-opt.cjs on this box).

  A  today                        dock 224 (70%)  page  80  frame 318x150  strip 200x156  chips in + hit
  B  strip 280 wide, two rows     dock 194 (61%)  page 110  frame 238x150  strip 280x106  chips in + hit
  C  strip 300 wide, two rows     dock 194 (61%)  page 110  frame 218x150  strip 300x106  chips in + hit
  D  strip 200 wide, two rows     dock 194 (61%)  page 110  frame 318x150  strip 200x106  chips OUT, taps land on #miniBar

Two facts fall out and both are in the guard's header: the dock's height comes from the strip, not from the frame (three
rows give 223-224 whether the frame is 150, 130 or 110, and hiding the time row changes nothing while the strip is three
rows), and a 200px column cannot hold six 44px transport chips in two rows, so page room >= 120px brings round 14236's
defect back. Main's decision on 2 Jan: A - this is a video player, and 30px of page room is not worth 25-31% of the video;
landscape mini exists so the video keeps playing while a little page shows, and the browsing happens in full landscape
where the dock sits in the page flow.

So this round changes no product code. It writes the measurement into the lane's register and lands a guard that pins the
shape as it is: frame at least 300px wide, dock within 70% plus a pixel, and every transport chip reachable. Proven both
ways on this box: green on the tip, and red with the C variant injected ("frame [33,101,218,150] beside a 300px strip").
"""
import os
import subprocess
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = 'tests/round17766-the-landscape-dock-keeps-its-video.browser.cjs'
NOTES = 'docs/lane-notes/w16.md'
src = open('/downloads/guard-17766.cjs', encoding='utf-8').read()
gp = os.path.join(cwd, GUARD)
with open(gp, 'w', encoding='utf-8', newline='\n') as fh:
    fh.write(src)
subprocess.run(['node', '--check', gp], check=True)
print('prep: wrote the guard for the landscape dock shape')

NOTE = """
## Round 17766 (lane w16, test-only): the landscape mini dock keeps its video - the page-room question, measured and closed

At 568x320 the landscape mini dock is 520x224 and leaves the page 80px above it. A round that wants the page more room has
to take it from the video, so the shapes were measured before anything was changed, one boot each, at 568x320 landscape
mini (frame = #frameBox, strip = #miniTools, chips = the six transport chips inside the strip and a tap at each centre):

| shape | dock | page room | frame | strip | transport chips |
| --- | --- | --- | --- | --- | --- |
| A today | 224 (70%) | 80px | 318x150 | 200x156 | all in, taps hit |
| B strip 280 wide, two rows | 194 (61%) | 110px | 238x150 | 280x106 | all in, taps hit |
| C strip 300 wide, two rows | 194 (61%) | 110px | 218x150 | 300x106 | all in, taps hit |
| D strip 200 wide, two rows | 194 (61%) | 110px | 318x150 | 200x106 | miniPlay/miniFwd/miniMute OUT, taps land on #miniBar |

The dock's height comes from the strip, not the frame: with three rows it is 223-224 whether the frame is 150, 130 or 110,
and hiding the time row changes nothing while the strip is three rows. A 200px column cannot hold six 44px transport chips
in two rows, so page room >= 120px brings round 14236's defect back (D). Main's decision on 2 Jan: A - a video player is
the video, 30px of page room is not worth 25-31% of it, and full landscape keeps the dock in the page flow where browsing
happens. tests/round17766-the-landscape-dock-keeps-its-video.browser.cjs pins that shape: frame >= 300px wide, dock <= 70%
plus a pixel, every transport chip reachable. Round 10034 pins the height, round 14236 the reachability, this one the width
- the three together make the trade impossible to take quietly.
eW16dockroom
"""

IDX = 'docs/lane-notes.md'
ip = os.path.join(cwd, IDX)
idx = open(ip, encoding='utf-8').read()
row_old = '| [w16.md](lane-notes/w16.md) | 127 |'
row_new = '| [w16.md](lane-notes/w16.md) | 128 |'
if row_new in idx:
    print('prep: the lane index already counts 128 sections for w16.md')
else:
    if idx.count(row_old) != 1:
        raise SystemExit('prep: expected one w16.md row at 127, found %d' % idx.count(row_old))
    idx = idx.replace(row_old, row_new, 1)
    with open(ip, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(idx)
    print('prep: the lane index counts 128 sections for w16.md')

np = os.path.join(cwd, NOTES)
s = open(np, encoding='utf-8').read()
if 'eW16dockroom' in s:
    print('prep: the register already carries the dock-room measurement')
else:
    s = s.rstrip('\n') + '\n' + NOTE
    with open(np, 'w', encoding='utf-8', newline='\n') as fh:
        fh.write(s)
    print('prep: wrote the dock-room measurement into the lane register')

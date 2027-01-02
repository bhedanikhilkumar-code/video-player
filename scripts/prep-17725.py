#!/usr/bin/env python3
"""Round 17725 (w16): the landscape dock bound follows the shape round 14236 gave it, not the one before it.

tests/round10034-the-phone-states-in-one-session.browser.cjs has been red since round 14236 (25 Dec), and the app is fine -
the guard's 61% line is older than the shape it measures. Round 13503 wrote that line for a dock of 194px (frame 150 plus a
106px strip) and said so in its own header. Round 14236 then grew #miniTools from two whole rows to three on purpose,
2*44+6+12 = 106 -> 3*44+12+12 = 156, because at 568x320 the transport row sat below the strip and a tap at miniFwd's centre
landed on #miniBar instead of the chip; that round's own guard pins every transport chip inside the box, and its message
records the dock at 224 of the 304 a 320-tall screen allows.

Bisected here on this box, one boot per commit: 9f79a75e5 (round 14236's parent) dock 194, share 61, PASS; be2781808 (round
14236) dock 224, share 70, RED; 13867 (d5bd168ec) and 13503 (e6de65957) also PASS at 194. So the line is stale, not the
product: it moves to 70% plus a pixel, with the reason in the code. The frame line (150) and the whole-chip lines stay
exactly where they were, so a round that buys the percentage by cutting a chip, or buys wholeness by growing the frame,
still reddens this guard.
"""
import subprocess
import sys

cwd = sys.argv[1] if len(sys.argv) > 1 else '.'
GUARD = 'tests/round10034-the-phone-states-in-one-session.browser.cjs'
p = cwd.rstrip('/') + '/' + GUARD
s = open(p, encoding='utf-8').read()

OLD = """      assert.ok(m.h <= Math.round(0.61 * m.vh) + 1, 'landscape ' + fs + ': dock at most 61% plus a pixel (' + m.h + ' of ' + m.vh + ')');"""

NEW = """      /* Round 17725 (w16): 61% plus a pixel was the promise of the 194px shape round 13503 pinned - frame 150 plus a
         106px strip. Round 14236 (worker 8) then grew #miniTools from two whole rows to three on purpose (2*44+6+12 =
         106 -> 3*44+12+12 = 156) because at 568x320 the transport row sat below the strip and a tap at miniFwd's centre
         landed on #miniBar, and its own guard (round14236-landscape-transport-reachable) pins every transport chip inside
         the box. Measured here on the tip: dock 224 of 320 (70%), #miniTools 156px with no cut chip at 16px, frame still
         150. So the bound follows the shape the app was given rather than the shape before it, and the frame and the
         whole-row lines below stay where they were - a round that buys the percentage by cutting a chip, or buys
         wholeness by growing the frame, still reddens this. */
      assert.ok(m.h <= Math.round(0.70 * m.vh) + 1, 'landscape ' + fs + ': dock at most 70% plus a pixel (' + m.h + ' of ' + m.vh + ')');"""

if '0.70 * m.vh' in s:
    print('prep: the landscape bound already follows the three-row shape')
else:
    if s.count(OLD) != 1:
        raise SystemExit('prep: expected one 61 percent landscape line, found %d' % s.count(OLD))
    s = s.replace(OLD, NEW, 1)
    open(p, 'w', encoding='utf-8', newline='\n').write(s)
    print('prep: the landscape bound follows the three-row shape (70 percent plus a pixel)')
subprocess.run(['node', '--check', p], check=True)

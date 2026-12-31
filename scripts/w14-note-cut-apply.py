#!/usr/bin/env python3
"""Round NUM (w14): a clamped note says it was cut, and keeps its whole sentence on the element.

Measured on origin/main `815c0dd55` at 320 wide on a short screen: the update note ("This page is still on the old
version - the new one did not load. Try Reload now again in a minute.") is clamped to three lines by the toast cap, and
the clamp carries `overflow: hidden` with no `text-overflow` - so the visible text stops mid-word at about ninety
characters ("...Try Reload now again in ") with nothing to say it was cut. The full sentence is on the element as title
and aria-label, but a person reading the screen sees a broken half-sentence.

Two rules get `text-overflow: ellipsis`, so a clamped note ends in an ellipsis: the short-screen three-line clamp and
the mini-dock two-line clamp. Nothing else changes - a note that fits is drawn exactly as before.
"""
import io
import os
import re
import sys

NUM = os.environ.get('VP_NUM') or (sys.argv[1] if len(sys.argv) > 1 else 'NUM')
GUARD = 'tests/round%s-a-clamped-note-says-it-was-cut.browser.cjs' % NUM
TEMPLATE = 'scripts/w14-note-cut-guard.tpl.cjs'

A1 = ("  #vpToast .vp-toast-text3391 {\n    display: -webkit-box !important;\n    -webkit-box-orient: vertical !important;\n"
      "    -webkit-line-clamp: 3 !important;\n    overflow: hidden !important;\n  }")
N1 = ("  #vpToast .vp-toast-text3391 {\n    display: -webkit-box !important;\n    -webkit-box-orient: vertical !important;\n"
      "    -webkit-line-clamp: 3 !important;\n    overflow: hidden !important;\n"
      "    /* Round %s (w14): the clamp cut the sentence mid-word with no sign that it had - the update note ended\n"
      "       \"...Try Reload now again in \". A clamped note ends in an ellipsis now; the whole sentence is still on the\n"
      "       element as title and aria-label. */\n"
      "    text-overflow: ellipsis !important;\n  }") % NUM

A2 = ("  flex:1 1 100%;min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;\n"
      "  overflow:hidden;white-space:normal;overflow-wrap:anywhere;text-align:left;")
N2 = ("  flex:1 1 100%;min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;\n"
      "  overflow:hidden;white-space:normal;overflow-wrap:anywhere;text-align:left;text-overflow:ellipsis;")


def read(p):
    return io.open(p, encoding='utf-8').read()


def write(p, t):
    d = os.path.dirname(p)
    if d:
        os.makedirs(d, exist_ok=True)
    io.open(p, 'w', encoding='utf-8', newline='\n').write(t)


def patch_index():
    s = read('index.html')
    for name, anchor in (('short-screen clamp', A1), ('mini-dock clamp', A2)):
        if s.count(anchor) != 1:
            raise SystemExit('round %s: the %s rule appears %d times' % (NUM, name, s.count(anchor)))
    s = s.replace(A1, N1, 1).replace(A2, N2, 1)
    write('index.html', s)
    return 'index.html'


if __name__ == '__main__':
    if not re.match(r'^\d+$', NUM):
        raise SystemExit('round %s: set VP_NUM to the claimed number' % NUM)
    touched = patch_index()
    write(GUARD, read(TEMPLATE).replace('%NUM%', NUM))
    print('round %s: %s, guard %s' % (NUM, touched, GUARD))

#!/usr/bin/env python3
"""Round w30, fourteenth round: the other four fields that state a rule in their placeholder get room for it.

Run from the tree root. It edits app-1 in place; the prep then relinks the bundle.

Measured on main (360 and 390 wide, English, Hindi and Gujarati):
  tgIn        "Tag (e.g. workout)"      box 170-200, text area 112-142, needs 128 - the padding alone takes 58px.
  whIn        "Title or link"           box 41-71, text area -17..13, needs 77 - the two chips beside it squeeze it.
  lpLinkIn303 "https://... .mp4 / .mp3 link"  box 173-203, text area 161-191, needs 225.
  clSearch422 "Search circuits, videos and loop names"  box 260-290, text area 210-240, needs 278.

Fixes, each measured before and after (row height, and the controls beside each field, are printed by the guard):
  tgIn        a 10px horizontal padding - 158px of text area, no layout change.
  whIn        its own line (the row wraps; 44 -> 92px, accepted: a cut label is worse than a line).
  lpLinkIn303 its own line in a wrapping row (48 -> 104px).
  clSearch422 a 10px padding, and the English placeholder shortened to "Search circuits, videos, loops". The Hindi and
              Gujarati placeholders already fit (196 and 198px), so the new key keeps their existing wording; the aria-label
              stays the full sentence, so the accessible name loses nothing.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-ph-rest: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

MARK = 'Round w30 (placeholder room, rest)'
if MARK in s:
    print('w30-ph-rest: already applied')
    sys.exit(0)

ANCHOR = '"html.calm-motion .vp-lock-no .vp-lock-card,html.low-fx .vp-lock-no .vp-lock-card{animation:none}");'
if s.count(ANCHOR) != 1:
    sys.exit('w30-ph-rest: the lock style anchor is not unique (%d)' % s.count(ANCHOR))

ADD = (ANCHOR + '\n'
    '    /* Round w30 (placeholder room, rest): the tag box, the where box, the direct-link box and the circuits search carry\n'
    '       their rule or example in the placeholder and were narrower than it - measured 360/390 wide, English/Hindi/Gujarati.\n'
    '       The padding alone was not enough for three of them, so the where box and the link box take a line of their own in a\n'
    '       wrapping row (44 -> 92px and 48 -> 104px), and the rest get a 10px horizontal padding. */\n'
    '    __vpAddStyle("#tagsCard .tg-row input{padding-left:10px;padding-right:10px}"\n'
    '      + "#whereCard input{flex:1 1 100% !important;min-width:0;padding-left:10px;padding-right:10px}"\n'
    '      + "#lpLinkRow303{display:flex !important;flex-wrap:wrap !important;gap:8px}"\n'
    '      + "#lpLinkIn303{flex:1 1 100% !important;width:100% !important;min-width:0;padding-left:10px;padding-right:10px}"\n'
    '      + "#clSearch422{padding-left:10px;padding-right:10px}");')

s = s.replace(ANCHOR, ADD, 1)

PH_OLD = '$("clSearch422").placeholder = T("Search circuits, videos and loop names");'
PH_NEW = '$("clSearch422").placeholder = T("Search circuits, videos, loops");'
if s.count(PH_OLD) != 1:
    sys.exit('w30-ph-rest: the circuits placeholder line is not unique (%d)' % s.count(PH_OLD))
s = s.replace(PH_OLD, PH_NEW, 1)

TR_OLD = '      "Search circuits, videos and loop names": ['
if s.count(TR_OLD) != 1:
    sys.exit('w30-ph-rest: the translation key is not unique (%d)' % s.count(TR_OLD))
i = s.find(TR_OLD)
j = s.find('\n', s.find(']', i))
entry = s[i:j]
TR_NEW = entry.replace('"Search circuits, videos and loop names"', '"Search circuits, videos, loops"', 1)
s = s[:j] + '\n      // Round w30: the placeholder is shorter so it fits its box; the Hindi and Gujarati lines already fit and are kept.\n      ' + TR_NEW.strip() + s[j:]

open(path, 'w', encoding='utf-8').write(s)
print('w30-ph-rest: style rule, placeholder and translation key added')

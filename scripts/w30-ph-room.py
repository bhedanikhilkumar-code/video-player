#!/usr/bin/env python3
"""Round w30, thirteenth round: the PIN fields get room to show the rule they state.

Run from the tree root. It edits app-1 in place; the prep then relinks the bundle.

Measured on main at 360, 390 and 430 wide: both PIN fields are 130px wide and the app's input padding takes about 33px off each
side, so the text area is 64px against placeholders that need 143px and 109px.
  lockIn1 "New PIN (4-6 digits)" needs 143px, shows "New PIN (4-6"
  lockIn2 "Repeat the PIN" needs 109px, shows "Repeat the PI"
So the 4-6 digit rule the app enforces (/^\\d{4,6}$/) is never on screen, and the two PIN boxes look the same.

One style rule gives both fields the panel's width and a 10px horizontal padding. It touches only these two: the other fields
measured in the same sweep (plName, tgIn, whIn, lpLinkIn303, clSearch422) sit in rows of their own, and a blanket rule collapsed
whIn to zero width in a trial, so those are left for their own round.
"""
import glob
import sys

files = [f for f in glob.glob('app-1.*.js')]
if len(files) != 1:
    sys.exit('w30-ph-room: expected one app-1 bundle, found %r' % files)
path = files[0]
s = open(path, encoding='utf-8').read()

MARK = 'Round w30 (placeholder room)'
if MARK in s:
    print('w30-ph-room: already applied')
    sys.exit(0)

ANCHOR = '"html.calm-motion .vp-lock-no .vp-lock-card,html.low-fx .vp-lock-no .vp-lock-card{animation:none}");'
if s.count(ANCHOR) != 1:
    sys.exit('w30-ph-room: the lock style anchor is not unique (%d)' % s.count(ANCHOR))

ADD = (ANCHOR + '\n'
    '    /* Round w30 (placeholder room): the two PIN boxes state the rule in their placeholder and were narrower than it -\n'
    '       130px with ~33px of padding each side, so the text area was 64px and "New PIN (4-6 digits)" showed as\n'
    '       "New PIN (4-6" while the 4-6 digit rule the app enforces was never on screen. They take the panel width now. */\n'
    '    __vpAddStyle("#lockIn1,#lockIn2{flex:1 1 100%;width:auto !important;min-width:0;padding-left:10px;padding-right:10px}");')

s = s.replace(ANCHOR, ADD, 1)
open(path, 'w', encoding='utf-8').write(s)
print('w30-ph-room: style rule added')

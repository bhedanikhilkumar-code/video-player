#!/usr/bin/env python3
"""Round 13509 (w9): the guard presses the label the page carries.

round10177 presses four playlist controls and holds that each answers once on the toast. It pressed a control labelled
"Sort A-Z"; the chip has said "Sort A to Z" since round 12503, which the app's own comment records ("this chip said 'Sort A-Z'
while its own confirm..."). So the guard could not find the control and failed on the premise rather than on the promise.

The label moves to what the page renders. The assertion about the answer is untouched: the sentence the app says for this
control is still "sorted A to Z", and the guard still requires it on the toast and not on the card line.
"""
import sys

G = 'tests/round10177-one-press-one-answer-on-four-controls.browser.cjs'
OLD = "    { label: 'Sort A-Z', names: /sorted A to Z/i },"
NEW = """    // Round 13509 (w9): the chip has said "Sort A to Z" since round 12503 - the app's own comment records the rename - so the
    // guard presses the label the page carries rather than the one it used to carry. The answer it asserts is unchanged.
    { label: 'Sort A to Z', names: /sorted A to Z/i },"""
s = open(G, encoding='utf-8').read()
if s.count(OLD) != 1:
    sys.exit('apply: the sort label is not where this round expects it (%d)' % s.count(OLD))
open(G, 'w', encoding='utf-8').write(s.replace(OLD, NEW, 1))
print('apply: the guard presses Sort A to Z')

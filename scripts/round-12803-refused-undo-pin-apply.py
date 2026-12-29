#!/usr/bin/env python3
"""Round 12803 (w3-storage): a pin, not a fix.

The Undo helper withholds its done message when libWriteRefused8851 says the write was refused, and every saver in the
app warns on its way out - so the person always learns the write was refused; what they lose is the particular promise.
That is a claim about every save path at once, and a claim about every path is the thing that rots first.

The round is the test file only: no bundle change, no relink.
"""
import os, sys

TEST = 'tests/round12803-a-refused-undo-still-says-the-write-was-refused.browser.cjs'
if os.path.exists(TEST):
    print('apply: the round is already in the tree: %s' % TEST)
else:
    sys.exit('apply: the round test is missing from the tree: %s' % TEST)

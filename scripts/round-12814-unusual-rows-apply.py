#!/usr/bin/env python3
"""Round 12814 (w3-storage): a restore keeps the rows it cannot read at a glance. A pin, not a fix."""
import os, sys
TEST = 'tests/round12814-a-restore-keeps-unusual-rows.browser.cjs'
if not os.path.exists(TEST):
    sys.exit('apply: the round test is missing from the tree: %s' % TEST)
print('apply: the round is in the tree: %s' % TEST)

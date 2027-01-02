#!/usr/bin/env python3
"""Round 17551 (lane w11): the local player's error line follows the page language, without pinning English.

Round 3451w4's guard pinned two English sentences and clicked #lpJumpBtn. The player now answers a broken file with a
different sentence, and #lpJumpBtn no longer exists (the jump complaint comes from submitting #lpJumpForm), so the guard
was red for a stale premise and never reached what it exists to check. The replacement reads the page's own sentences at
run time and holds the behaviour instead.
"""
import os
import shutil
import subprocess
import sys

cwd = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else os.getcwd())
os.chdir(cwd)
OLD = 'tests/round3451w4-status-lines-follow-language.browser.cjs'
NEW = 'tests/round17551-the-error-line-follows-the-page-language.browser.cjs'
PREP = 'scripts/prep-17551.py'
SRC = '/tmp/w11kit/guard-17551.cjs'

if not os.path.exists(OLD):
    print('round 17551: %s is not in the tree - re-read it' % OLD)
    sys.exit(5)
shutil.copyfile(SRC, NEW)
subprocess.run(['node', '--check', NEW], check=True)
os.remove(OLD)
print('round 17551: replaced %s with %s' % (OLD, NEW))

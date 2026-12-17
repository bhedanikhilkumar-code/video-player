#!/usr/bin/env python3
"""Finish the tail a killed landing dropped: delete a merged branch that is still on origin.

Round 8603, from main. A landing does its last steps after the merge - delete the branch, release the lock - and a call that hits
its wall between those steps leaves the branch behind. Two lanes hit it tonight (my 8600, and w5 earlier), and the next person to
notice is whoever reads the branch list.

The rule is the merge, not the name: the branch is deleted only when its head is already an ancestor of origin/main, which is what
"merged" means in git. A branch that is not merged is refused, loudly, and left alone.

    python3 scripts/resume-tail.py w4/round8600-a-failed-beat-prints-its-request
"""
import json
import os
import sys
import urllib.error

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import importlib.util

_spec = importlib.util.spec_from_file_location('land', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'land.py'))
land = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(land)


def resume_tail(tok, branch, api=None):
    """Delete `branch` if it is merged into the default branch. Returns True when there is nothing left to do.

    Reads before it writes: a missing branch is success, an unmerged branch is a refusal, and only an ancestor of main is deleted.
    """
    api = api or land.api
    ref = '/repos/%s/git/ref/heads/%s' % (land.REPO, branch)
    try:
        head = api('GET', ref, tok=tok)['object']['sha']
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print('resume-tail: %s is not on origin, so there is no tail to finish.' % branch)
            return True
        print('resume-tail: could not read %s (http %s), so nothing was deleted.' % (branch, e.code))
        return False
    # Round 8682, found by running this on a real leftover: the compare direction was read backwards. The call is
    # compare/BRANCH...main, so GitHub's "ahead" means MAIN is ahead of the branch - the branch is behind and therefore merged - and
    # "behind" means main is behind it, which is unmerged work. The first version had those two the wrong way round, and its own test
    # encoded the same mistake, so the test agreed with the bug. A real branch that was already on main is what caught it.
    # Round 8684, found by pointing this at a throwaway branch whose commit shares no history with main: the compare answers 404, not
    # a status, and the first version let that traceback out. A branch with no common ancestor with main carries work main does not
    # have, so it is the refusal case - the same answer as "behind", reached by a different route.
    try:
        cmp = api('GET', '/repos/%s/compare/%s...main' % (land.REPO, head), tok=tok)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print('resume-tail: %s is at %s and shares no history with main, so it carries work main does not have and it stays.'
                  % (branch, head[:8]))
            return False
        print('resume-tail: could not compare %s with main (http %s), so nothing was deleted.' % (branch, e.code))
        return False
    status = cmp.get('status')
    if status not in ('identical', 'ahead'):
        print('resume-tail: %s is at %s and compares as %s against main, so it carries work main does not have and it stays.'
              % (branch, head[:8], status))
        return False
    try:
        api('DELETE', '/repos/%s/git/refs/heads/%s' % (land.REPO, branch), tok=tok)
    except urllib.error.HTTPError as e:
        print('resume-tail: %s is merged but the delete answered http %s.' % (branch, e.code))
        return False
    try:
        api('GET', ref, tok=tok)
    except urllib.error.HTTPError as e:
        if e.code == 404:
            print('resume-tail: %s was merged at %s and is now deleted (the ref reads back as gone).' % (branch, head[:8]))
            return True
        print('resume-tail: deleted %s but could not read it back (http %s).' % (branch, e.code))
        return False
    print('resume-tail: the delete answered and %s is still there.' % branch)
    return False


def main(argv):
    if len(argv) != 2:
        print(__doc__.strip().splitlines()[-1].strip())
        return 2
    return 0 if resume_tail(land.token(), argv[1]) else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv))

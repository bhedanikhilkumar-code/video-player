#!/usr/bin/env python3
# Round 13386 (w11): the desk's own two cut points - a placeholder read as a path, and a tag published after everything
# that can be cut. Both are about what a lane can read off the screen when its call dies.
import os, subprocess, sys
ROUND = '13386'

PLAN_OLD = """        else:
            plan[parts[0]] = parts[1:]
    return plan"""
PLAN_NEW = """        else:
            plan[parts[0]] = parts[1:]
    # Round 13386 (w11): a prep that prints "delete -" as a placeholder for "nothing" used to be parsed as a request to
    # delete a path literally named "-", and that request travelled all the way to createCommitOnBranch, which refused it
    # with "A path was requested for deletion which does not exist as of commit <sha>" - a sentence about the repository
    # for a mistake in the prep's output. A dash is not a path. Refuse it here, where the plan is read and the mistake is.
    for key in ('files', 'delete'):
        for path in plan.get(key) or ():
            if path.strip() in ('-', '--', ''):
                raise SystemExit('prep: the "%s" line names "%s", which is a placeholder, not a path. A prep that deletes '
                                 'nothing prints "delete" with nothing after it, or leaves the line out entirely.'
                                 % (key, path))
    return plan"""

TAG_OLD = """        print(merge_line(args.base, sha, merge['sha'], pr.get('number'), stack_shas))
        _PHASE['merged'] = True
        _PHASE['last'] = 'merged'"""
TAG_NEW = """        print(merge_line(args.base, sha, merge['sha'], pr.get('number'), stack_shas))
        _PHASE['merged'] = True
        _PHASE['last'] = 'merged'
        # Round 13386 (w11), from main and w10's 13376: the tag is the thing that makes the version real, and it used to be
        # published after the claim release, the ledger audit and the branch delete - so a call cut at the wall between the
        # merge and the tag left a landed merge, a version on main that nobody could release, and no line anywhere saying so
        # (w10 found it by looking for a "published tag" line that was not there). It is published here now, immediately
        # after the proof line: a cut after this point leaves the version published, and everything still owed - the branch
        # delete, the claim release, the audit - is recoverable and visible.
        maybe_publish_release(tok, merge['sha'], args.files)
        phase('release')"""

TAG_LATE_OLD = """    drop_branch(tok, args.branch, root)
    phase('branch')
    maybe_publish_release(tok, merge['sha'], args.files)
    phase('release')"""
TAG_LATE_NEW = """    drop_branch(tok, args.branch, root)
    phase('branch')"""


def patch(path, old, new, label):
    s = open(path, encoding='utf8').read()
    if new in s:
        print('apply: %s already applied' % label)
        return 0
    if s.count(old) != 1:
        print('apply: %s has %d anchors, expected 1' % (label, s.count(old)))
        return 2
    open(path, 'w', encoding='utf8').write(s.replace(old, new))
    print('apply: %s done' % label)
    return 0


if __name__ == '__main__':
    for old, new, label in ((PLAN_OLD, PLAN_NEW, 'a placeholder is refused where the plan is read'),
                            (TAG_OLD, TAG_NEW, 'the tag is published before anything that can be cut'),
                            (TAG_LATE_OLD, TAG_LATE_NEW, 'the old tag call after the branch delete is gone')):
        rc = patch('scripts/land.py', old, new, label)
        if rc:
            sys.exit(rc)
    r = subprocess.run([sys.executable, '-c', 'import ast;ast.parse(open("scripts/land.py").read())'], capture_output=True, text=True)
    if r.returncode != 0:
        print('apply: scripts/land.py does not parse: ' + (r.stderr or r.stdout).strip())
        sys.exit(3)
    print('apply: scripts/land.py parses')

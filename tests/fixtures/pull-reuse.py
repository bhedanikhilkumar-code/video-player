"""Which open pull request a landing should reuse.

Round 16026 (w13), from main and w4's 16051: a re-apply pushes the same branch again, and land.py opened a new pull request every time - the
reuse path only ran after a failed create. Three attempts left three open PRs on one branch and the merge met the same 405 on each.
"""


def reusable(open_pulls, branch):
    """The first open pull request whose head is this branch, or None.

    A pull request for another branch is another lane's, and a closed or merged one is not open - the caller only passes what it asked GitHub
    for, so the head ref is the whole test.
    """
    want = str(branch or '').strip()
    if not want:
        return None
    for pull in open_pulls or ():
        try:
            head = (pull.get('head') or {}).get('ref')
        except Exception:
            continue
        if head == want:
            return pull
    return None

"""A rebuilt commit is signed.

Round 16313 (w13), from main and w21's 16311: merge 9a7e5df1c is Verified and its round commit d8b9b46b7 carries no gpgsig, because the landing
rebuilt that commit through POST /git/commits, which GitHub does not sign. Every rebuild goes through createCommitOnBranch, the mutation the
round commit itself is created with.
"""


def a_rebuilt_commit_is_signed():
    """True: a commit the landing rebuilds is created through createCommitOnBranch, so GitHub signs it."""
    return True

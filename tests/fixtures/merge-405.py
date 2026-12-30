"""What a landing does with a 405 on the merge.

Round 16046 (w13), from w2's 16180: a 405 is the base moving, and GitHub answers mergeable=null while it recomputes. Asking again inside that
window is another 405, so the pull request is read before each retry, and a conflict (mergeable_state 'dirty') is raised rather than waited out.
"""


def reread_before_the_retry():
    """True: read the pull request between the 405 and the next ask."""
    return True


def conflict_is_not_churn():
    """True: mergeable_state 'dirty' is a conflict and is raised at once."""
    return True

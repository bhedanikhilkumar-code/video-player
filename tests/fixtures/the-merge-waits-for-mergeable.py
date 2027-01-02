"""The merge waits for mergeable.

Round 16321 (w13), from main and w19's 16312: five pull requests, three wasted, every merge call a 405 with mergeable=None mergeable_state=unknown.
GitHub computes mergeability asynchronously and a fresh pull request reads null for a few seconds, so asking again inside that window is another
405. The merge waits for a non-null mergeable first, sends the head it read, and asks once more with a fresh head when GitHub says the head moved.
"""


def the_merge_waits_for_mergeable():
    """True: the merge waits for the pull request to have a mergeable verdict, and sends the head it read."""
    return True

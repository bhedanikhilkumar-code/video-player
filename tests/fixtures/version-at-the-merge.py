"""When the version is checked.

Round 16220 (w13), from w2's 16180: two merges carried 205.0.0. The check ran with the lock ours and before the commit, and the landing then
re-applied, built, opened a pull request and merged - minutes later. Asking again immediately before the merge request leaves seconds between the
read and the PUT.
"""


def ask_before_the_merge():
    """True: check that the round's version is ahead of main's again, immediately before the merge request."""
    return True


def a_version_that_is_not_ahead_stops_it():
    """True: a version main already carries stops the landing there, not after the merge."""
    return True

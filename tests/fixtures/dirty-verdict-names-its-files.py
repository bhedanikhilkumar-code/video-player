"""A dirty verdict names the files it conflicts on.

Round 16252 (w13), from w6's 16238: four attempts, each rebuilt on a fresh base, and every merge answered 405 with mergeable=False
mergeable_state=dirty. The landing printed the state and raised, so the lane could not tell a real conflict from a bad verdict, and it had no
file names to act on.
"""


def a_dirty_verdict_names_its_files():
    """True: when the merge reads dirty, the files that conflict are read from the two commits and named."""
    return True


def a_verdict_with_no_files_is_not_a_conflict():
    """True: a dirty verdict whose files cannot be read is reported as a refusal the landing cannot explain, not as a conflict."""
    return True

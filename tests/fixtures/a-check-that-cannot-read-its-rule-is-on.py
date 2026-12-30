"""A check that cannot read its rule is on.

Round 16324 (w13), from 16299's own landing: the merge-version rule lived in a fixture the round itself added, the merge path restored the
worktree to the base before merging, and the loader answered False - so the check was skipped and 16299 merged a duplicate version. A safety
check that cannot read its rule is ON.
"""


def a_check_that_cannot_read_its_rule_is_on():
    """True: a rule that cannot be read leaves its check on, not off."""
    return True

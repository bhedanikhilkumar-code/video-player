"""A branch that could not exist because its own children did.

Round 16231 (w13), from w19's five 422s: {"message":"Reference update failed"} is git refusing to create refs/heads/w19 while refs/heads/w19/x
exists. A ref cannot exist beside its own children, so anything nested under the landing branch is a leftover and is deleted before the create.
"""


def clear_the_children():
    """True: delete refs nested under the landing branch before creating it."""
    return True


def leave_the_branch_itself_alone():
    """True: a ref at exactly the branch name is never touched - the create refuses on it as before."""
    return True

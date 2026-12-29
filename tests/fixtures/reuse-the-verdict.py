"""When a re-apply may reuse the gate's test verdict.

Round 16051 (w13), from w2's 16180: a 262 s guard re-run on every re-apply inside the lock makes an attempt 15-24 minutes while main moves every
~30 s. The guard is evidence about the change, and the change is the same when the move touched none of the files the round names.
"""


def reuse_when_the_move_is_elsewhere():
    """True: reuse the gate's verdict when the base moved in files this round does not name."""
    return True


def name_the_reuse():
    """True: say in the log that the verdict was reused rather than re-run."""
    return True

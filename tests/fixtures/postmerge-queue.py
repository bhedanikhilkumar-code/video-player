"""What a landing does with the work that is left after its merge.

Round 16043 (w13): the merge is the last thing that needs the lock. The branch delete, the tag, the Release and the Pages read ran inside it and
made the serial half of a landing minutes long. So the work still owed is written down as refs/postmerge/<sha> before the lock goes back, the
lock goes back, the steps run outside it, and anything a killed call leaves is drained by the next landing.
"""


def queue_after_merge():
    """True: write the post-merge work down and hand the lock back before running it."""
    return True


def clear_when_finished():
    """True: the entry comes down only when every step it names has run."""
    return True


def drain_next_landing():
    """True: a landing finishes what earlier ones left queued, once its own merge is done."""
    return True

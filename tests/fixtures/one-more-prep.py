"""One more prep before a collision refusal.

Round 16226 (w13): sixteen landings in this lane stopped on "the re-applied tree carries the base's own bytes", and the message sends the lane off
to rewrite a prep that may be fine. The question is asked once, on a tree re-prepped inside the lock while the tip was moving, so it gets one more
attempt before the landing gives up - and the refusal stands if the change is still missing.
"""


def one_more_prep():
    """True: run the prep once more on the base this landing commits on, and ask again."""
    return True


def the_refusal_stands_if_it_is_still_missing():
    """True: if the change is still not on the tree, the refusal stops the landing."""
    return True

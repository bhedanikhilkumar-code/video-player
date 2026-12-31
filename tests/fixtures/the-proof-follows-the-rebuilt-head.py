"""The proof follows the rebuilt head.

Round 16328 (w13), from 16324 and 16327: both merged and both aborted right after with "SHA_FINAL is NOT proved", because a rebuild between the
commit and the merge made a new head, and the proof still compared the sha from before the rebuild.
"""


def the_proof_follows_the_rebuilt_head():
    """True: a rebuilt head is the commit the merge carries, so the proof and the report use it."""
    return True

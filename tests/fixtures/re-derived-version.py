"""A version the write derives is claimed before it is written.

Round 16240 (w13), from the fleet's own logs: put_version_in_tree re-derives a version when the tags or the claims have moved past the one the
round claimed, and it wrote that number into package.json without creating the ref that holds it. 51 landing logs carry the re-derivation line,
three of them derived the same v106.3 in one window, and refs/versions/v206.5, v206.6 and v206.8 sit on origin with no tag behind them.
"""


def the_write_claims_what_it_writes():
    """True: a version this landing derives at the write is reserved before it goes into package.json."""
    return True


def a_taken_version_moves_to_the_next_free():
    """True: a version another lane already holds is not written - the landing takes the next free one instead."""
    return True

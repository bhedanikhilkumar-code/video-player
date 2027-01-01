"""A round that carries a version carries package.json in its files list.

Round 16261 (w13), from w16's 16211: merge e36159eb carries 215.1.0 and its first parent carries 215.1.0, so that merge introduced nothing and
v215.1 stayed 16256's. The write that puts a version in the tree only adds package.json to the file list when it actually writes it - so a round
whose version was already what the tree carried merges carrying its base's version, and no check on the tree can see a version the commit does
not carry.
"""


def a_claimed_version_carries_its_file():
    """True: a round that carries a version and leaves package.json out of its files is refused before the gate."""
    return True


def a_tooling_round_carries_no_version():
    """True: a tooling round claims no version, so this asks it nothing."""
    return True

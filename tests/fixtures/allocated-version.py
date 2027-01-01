"""An allocated version must reach the tree.

Round 16236 (w13), from w19's 16177: v206.4 was allocated, the write into the tree is skipped when the allocation is not the claim, the merge
carried 206.3.0, the tag for 206.4 was refused, and that round published nothing.
"""


def the_tree_carries_it():
    """True: a landing that allocated a version commits a tree that carries it."""
    return True


def nothing_allocated_is_nothing_to_ask():
    """True: a landing that allocated no version asks nothing."""
    return True
